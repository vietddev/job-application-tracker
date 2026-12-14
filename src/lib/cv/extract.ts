import { DOMParser } from "@xmldom/xmldom";
import JSZip from "jszip";
import mammoth from "mammoth";
import { getDocumentProxy } from "unpdf";
import { identifyCvUpload, type CvFileKind } from "@/lib/cv/file";
import { BULLET, columnBoundary, hasContactSignal, matchHeading } from "@/lib/cv/sections";

export type ExtractedDocument = {
  text: string;
  kind: CvFileKind;
  mimeType: string;
  multiColumn: boolean;
  hasTable: boolean;
};

export async function extractCv(
  filename: string,
  bytes: Uint8Array,
): Promise<{ ok: true; document: ExtractedDocument } | { ok: false; error: string }> {
  const identified = identifyCvUpload(filename, bytes);
  if (!identified.ok) return identified;

  try {
    if (identified.kind === "pdf") {
      const pdf = await extractPdf(bytes);
      return {
        ok: true,
        document: { ...pdf, kind: "pdf", mimeType: identified.mimeType, hasTable: false },
      };
    }
    const docx = await extractDocx(bytes);
    return {
      ok: true,
      document: { ...docx, kind: "docx", mimeType: identified.mimeType, multiColumn: false },
    };
  } catch (error) {
    console.error("CV extract failed:", error instanceof Error ? error.message : "unknown error");
    return { ok: false, error: "Harbor couldn't read that file. Try a text PDF or a DOCX." };
  }
}

type PositionedItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
};

type PdfTextItem = {
  str: string;
  transform: number[];
  width: number;
  height: number;
};

function isPdfTextItem(item: unknown): item is PdfTextItem {
  if (!item || typeof item !== "object") return false;
  const candidate = item as PdfTextItem;
  return typeof candidate.str === "string" && Array.isArray(candidate.transform);
}

/** Font size from either axis of the text matrix, so a larger header face is kept. */
function fontSizeOf(item: PdfTextItem) {
  const [a = 0, b = 0, c = 0, d = 0] = item.transform;
  return Math.max(item.height || 0, Math.hypot(a, b), Math.hypot(c, d));
}

function toPositioned(item: PdfTextItem): PositionedItem {
  const transform = item.transform;
  return {
    str: item.str,
    x: transform[4] ?? 0,
    y: transform[5] ?? 0,
    width: item.width || 0,
    fontSize: fontSizeOf(item),
  };
}

/**
 * Group glyphs into lines by baseline. A fixed 3px band splits a large name
 * whose letters sit a few points apart; half the larger font size keeps that
 * header together and still separates normal body lines.
 */
function sameLine(lineFont: number, itemFont: number, lineY: number, itemY: number) {
  const tolerance = Math.max(lineFont, itemFont, 1) * 0.45;
  return Math.abs(itemY - lineY) <= tolerance;
}

function joinLine(items: PositionedItem[]) {
  const ordered = [...items].sort((left, right) => left.x - right.x || right.y - left.y);
  let text = "";
  let end = Number.NEGATIVE_INFINITY;
  for (const item of ordered) {
    const size = item.fontSize || 12;
    if (text && item.x - end > size * 0.15) text += " ";
    text += item.str;
    end = Math.max(end, item.x + item.width);
  }
  return text.replace(/[^\S\n]+/g, " ").trim();
}

function textFromColumn(page: PositionedItem[]) {
  const lines: string[] = [];
  const items = page.filter((item) => item.str.trim());
  items.sort((left, right) => right.y - left.y || left.x - right.x);
  const groups: { y: number; fontSize: number; items: PositionedItem[] }[] = [];
  for (const item of items) {
    const group = groups.at(-1);
    if (group && sameLine(group.fontSize, item.fontSize, group.y, item.y)) {
      group.items.push(item);
      group.fontSize = Math.max(group.fontSize, item.fontSize);
    } else {
      groups.push({ y: item.y, fontSize: item.fontSize, items: [item] });
    }
  }
  let hanging: { x: number; y: number } | null = null;
  for (const group of groups) {
    const line = joinLine(group.items);
    if (!line) continue;
    const x = Math.min(...group.items.map((item) => item.x));
    const size = group.fontSize || 12;
    if (hanging && x > hanging.x + size * 0.3 && x < hanging.x + size * 4 &&
        hanging.y - group.y < size * 1.8 && !BULLET.test(line) && !matchHeading(line)) {
      lines[lines.length - 1] += " " + line;
      hanging.y = group.y;
    } else {
      lines.push(line);
      hanging = BULLET.test(line) ? { x, y: group.y } : null;
    }
  }
  return lines.join("\n");
}

async function extractPdf(bytes: Uint8Array) {
  const pdf = await getDocumentProxy(bytes);
  const pages: string[] = [];
  let multiColumn = false;
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const items = content.items.flatMap((item) => isPdfTextItem(item) && item.str.trim() ? [toPositioned(item)] : []);
      const split = columnBoundary(
        items.map((item) => ({ text: item.str, x: item.x, y: item.y })),
        page.getViewport({ scale: 1 }).width,
      );
      if (split == null) {
        pages.push(textFromColumn(items));
      } else {
        multiColumn = true;
        pages.push(textFromColumn(items.filter((item) => item.x < split)));
        pages.push(textFromColumn(items.filter((item) => item.x >= split)));
      }
    }
    return { text: pages.join("\n"), multiColumn };
  } finally {
    await pdf.cleanup();
  }
}

async function contactLines(buffer: Buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const contacts = new Set<string>();
  for (const part of zip.file(/^word\/(?:header|footer)\d*\.xml$/).slice(0, 12)) {
    const xml = await part.async("string");
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    for (const p of Array.from(doc.getElementsByTagName("w:p"))) {
      const line = Array.from(p.getElementsByTagName("w:t")).map((run) => run.textContent).join("").trim();
      if (hasContactSignal(line)) contacts.add(line);
    }
  }
  return [...contacts];
}

async function extractDocx(bytes: Uint8Array) {
  const buffer = Buffer.from(bytes);
  // Mammoth resolves numbering inherited from paragraph styles as well as direct list properties.
  // Read only plain text from the converted structure. Never render document HTML or images.
  const [html, contacts] = await Promise.all([
    mammoth.convertToHtml({ buffer }, {
      includeEmbeddedStyleMap: false,
      convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
    }),
    contactLines(buffer),
  ]);
  const doc = new DOMParser().parseFromString("<main>" + html.value + "</main>", "text/html");
  const lines: string[] = [...contacts];
  function visit(node: Node) {
    const tag = node.nodeName.toLowerCase();
    if (/^(p|li|h[1-6])$/.test(tag)) {
      const children = Array.from(node.childNodes);
      const nested = (child: Node) => /^(ul|ol)$/i.test(child.nodeName);
      const text = children.filter((child) => !nested(child)).map((child) =>
        child.nodeName === "br" ? "\n" : child.textContent,
      ).join("").trim();
      if (text) lines.push(tag === "li" && !BULLET.test(text) ? "• " + text : text);
      children.filter(nested).forEach(visit);
    } else {
      Array.from(node.childNodes ?? []).forEach(visit);
    }
  }
  visit(doc.documentElement);
  return { text: lines.join("\n"), hasTable: doc.getElementsByTagName("table").length > 0 };
}

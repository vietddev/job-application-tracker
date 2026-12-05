import mammoth from "mammoth";
import { getDocumentProxy } from "unpdf";
import { identifyCvUpload, type CvFileKind } from "@/lib/cv/file";
import { looksLikeMultiColumn } from "@/lib/cv/sections";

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

function textFromPages(pages: PositionedItem[][]) {
  const lines: string[] = [];
  for (const page of pages) {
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
    for (const group of groups) {
      const line = joinLine(group.items);
      if (line) lines.push(line);
    }
  }
  return lines.join("\n");
}

async function extractPdf(bytes: Uint8Array) {
  const pdf = await getDocumentProxy(bytes);
  const pages: PositionedItem[][] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const items = content.items.flatMap((item) => (isPdfTextItem(item) ? [toPositioned(item)] : []));
    pages.push(items);
  }
  const multiColumn = pages.some((page) =>
    looksLikeMultiColumn(
      page.filter((item) => item.str.trim()).map((item) => ({ text: item.str, x: item.x, y: item.y })),
    ),
  );
  return { text: textFromPages(pages), multiColumn };
}

async function extractDocx(bytes: Uint8Array) {
  const buffer = Buffer.from(bytes);
  const [raw, html] = await Promise.all([
    mammoth.extractRawText({ buffer }),
    mammoth.convertToHtml({ buffer }),
  ]);
  return {
    text: raw.value,
    hasTable: /<table\b/i.test(html.value),
  };
}

import mammoth from "mammoth";
import { extractTextItems, getDocumentProxy, type StructuredTextItem } from "unpdf";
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

function textFromPages(pages: StructuredTextItem[][]) {
  const lines: string[] = [];
  for (const page of pages) {
    const sorted = page
      .filter((item) => item.str.trim())
      .sort((left, right) => right.y - left.y || left.x - right.x);
    let currentY: number | null = null;
    let buffer: string[] = [];
    const flush = () => {
      const line = buffer.join(" ").replace(/\s+/g, " ").trim();
      if (line) lines.push(line);
      buffer = [];
    };
    for (const item of sorted) {
      if (currentY != null && Math.abs(item.y - currentY) > 3) flush();
      buffer.push(item.str);
      currentY = item.y;
      if (item.hasEOL) {
        flush();
        currentY = null;
      }
    }
    flush();
  }
  return lines.join("\n");
}

async function extractPdf(bytes: Uint8Array) {
  const pdf = await getDocumentProxy(bytes);
  const positioned = await extractTextItems(pdf);
  const multiColumn = positioned.items.some((page) =>
    looksLikeMultiColumn(
      page.filter((item) => item.str.trim()).map((item) => ({ text: item.str, x: item.x, y: item.y })),
    ),
  );
  return { text: textFromPages(positioned.items), multiColumn };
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

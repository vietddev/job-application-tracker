import { CV_TOO_LARGE_MESSAGE, MAX_CV_BYTES } from "@/lib/cv/limits";

export { CV_TOO_LARGE_MESSAGE, MAX_CV_BYTES };

export const PDF_MIME = "application/pdf";
export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type CvFileKind = "pdf" | "docx";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

export function fileExtension(filename: string) {
  const base = filename.split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

export function nameFromFilename(filename: string) {
  const base = (filename.split(/[/\\]/).pop() ?? "").replace(/\.[^.]+$/, "");
  const cleaned = base.replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned || "CV";
}

export function hasPdfMagic(bytes: Uint8Array) {
  if (bytes.length < PDF_MAGIC.length) return false;
  return PDF_MAGIC.every((byte, index) => bytes[index] === byte);
}

export function hasZipMagic(bytes: Uint8Array) {
  if (bytes.length < 4) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false;
  const kind = bytes[2];
  const next = bytes[3];
  return (
    (kind === 0x03 && next === 0x04) ||
    (kind === 0x05 && next === 0x06) ||
    (kind === 0x07 && next === 0x08)
  );
}

export function containsAscii(bytes: Uint8Array, needle: string) {
  const encoded = Buffer.from(needle, "utf8");
  if (encoded.length === 0 || bytes.length < encoded.length) return false;
  const limit = bytes.length - encoded.length;
  for (let start = 0; start <= limit; start += 1) {
    let matched = true;
    for (let offset = 0; offset < encoded.length; offset += 1) {
      if (bytes[start + offset] !== encoded[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

export function hasDocxMagic(bytes: Uint8Array) {
  return hasZipMagic(bytes) && containsAscii(bytes, "word/document.xml");
}

export function identifyCvUpload(
  filename: string,
  bytes: Uint8Array,
): { ok: true; kind: CvFileKind; mimeType: string } | { ok: false; error: string } {
  if (bytes.byteLength === 0) {
    return { ok: false, error: "That file is empty." };
  }
  if (bytes.byteLength > MAX_CV_BYTES) {
    return { ok: false, error: CV_TOO_LARGE_MESSAGE };
  }

  const extension = fileExtension(filename);
  const pdf = hasPdfMagic(bytes);
  const docx = hasDocxMagic(bytes);

  if (extension === "pdf" && pdf && !docx) {
    return { ok: true, kind: "pdf", mimeType: PDF_MIME };
  }
  if (extension === "docx" && docx && !pdf) {
    return { ok: true, kind: "docx", mimeType: DOCX_MIME };
  }

  return {
    ok: false,
    error: "Upload a PDF or DOCX up to 4 MB. Harbor checks the file contents, not just the name.",
  };
}

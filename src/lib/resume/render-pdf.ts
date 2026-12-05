import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import { ResumePdfDocument } from "@/lib/resume/pdf-document";
import type { ResumeContent } from "@/lib/resume/content";

export async function renderResumePdf(content: ResumeContent) {
  const element = createElement(ResumePdfDocument, { content }) as ReactElement<DocumentProps>;
  return renderToBuffer(element);
}

export function resumePdfFilename(name: string) {
  const safe = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `${safe || "resume"}.pdf`;
}

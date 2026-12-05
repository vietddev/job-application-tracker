import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { renderResumePdf, resumePdfFilename } from "@/lib/resume/render-pdf";
import { getResumeForExport } from "@/lib/resumes";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const { id } = await context.params;
  const resume = await getResumeForExport(auth.user.id, id);
  if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });

  const pdf = await renderResumePdf(resume.content);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${resumePdfFilename(resume.name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

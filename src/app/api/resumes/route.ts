import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, requireApiUser } from "@/lib/http";
import { createResume, listResumes } from "@/lib/resumes";
import { parseResumeContent } from "@/lib/resume/content";
import { zodMessage } from "@/lib/validators";

const createSchema = z.object({
  name: z.string().trim().min(1, "Give the resume a name.").max(80, "That name is too long."),
  content: z.unknown().optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const resumes = await listResumes(auth.user.id);
  return NextResponse.json({ resumes });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const parsed = createSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  const content =
    parsed.data.content === undefined ? undefined : parseResumeContent(parsed.data.content);
  if (parsed.data.content !== undefined && !content) {
    return NextResponse.json({ error: "That resume could not be saved." }, { status: 400 });
  }

  const created = await createResume(auth.user.id, parsed.data.name, content ?? undefined);
  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }
  return NextResponse.json({ resume: created.resume }, { status: 201 });
}

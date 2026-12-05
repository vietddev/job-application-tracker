import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { duplicateResume } from "@/lib/resumes";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const resume = await duplicateResume(auth.user.id, id);
  if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  return NextResponse.json({ resume }, { status: 201 });
}

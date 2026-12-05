import { NextResponse } from "next/server";
import { z } from "zod";
import { readJson, requireApiUser } from "@/lib/http";
import { deleteResume, getResume, updateResume } from "@/lib/resumes";
import { zodMessage } from "@/lib/validators";

const patchSchema = z
  .object({
    name: z.string().optional(),
    content: z.unknown().optional(),
  })
  .refine((value) => value.name !== undefined || value.content !== undefined, {
    message: "Nothing to update.",
  });

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const resume = await getResume(auth.user.id, id);
  if (!resume) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  return NextResponse.json({ resume });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  const updated = await updateResume(auth.user.id, id, parsed.data);
  if (!updated.ok && updated.reason === "invalid") {
    return NextResponse.json({ error: updated.error }, { status: 400 });
  }
  if (!updated.ok) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  return NextResponse.json({ resume: updated.resume });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const deleted = await deleteResume(auth.user.id, id);
  if (!deleted) return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}

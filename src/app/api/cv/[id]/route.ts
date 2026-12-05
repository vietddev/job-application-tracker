import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteCv, getCv, renameCv } from "@/lib/cv/files";
import { readJson, requireApiUser } from "@/lib/http";
import { zodMessage } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

const renameSchema = z.object({
  name: z.string().trim().min(1, "Give the CV a name.").max(80, "That name is too long."),
});

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const cv = await getCv(auth.user.id, id);
  if (!cv) return NextResponse.json({ error: "CV not found." }, { status: 404 });
  return NextResponse.json({ cv });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const parsed = renameSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }
  const result = await renameCv(auth.user.id, id, parsed.data.name);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 400;
    const error = result.reason === "not_found" ? "CV not found." : result.error;
    return NextResponse.json({ error }, { status });
  }
  return NextResponse.json({ cv: result.cv });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const deleted = await deleteCv(auth.user.id, id);
  if (!deleted) return NextResponse.json({ error: "CV not found." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}

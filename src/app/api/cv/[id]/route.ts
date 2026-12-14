import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteCv, getCv, renameCv, setCvType } from "@/lib/cv/files";
import { readJson, requireApiUser } from "@/lib/http";
import { zodMessage } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    name: z.string().trim().min(1, "Give the CV a name.").max(80, "That name is too long.").optional(),
    cvType: z.enum(["TECH", "REGULAR", "AUTO"]).optional(),
  })
  .refine((value) => value.name != null || value.cvType != null, { message: "Nothing to update." });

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
  const parsed = patchSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }
  if (parsed.data.name) {
    const renamed = await renameCv(auth.user.id, id, parsed.data.name);
    if (!renamed.ok) {
      const status = renamed.reason === "not_found" ? 404 : 400;
      const error = renamed.reason === "not_found" ? "CV not found." : renamed.error;
      return NextResponse.json({ error }, { status });
    }
  }
  if (parsed.data.cvType) {
    const typed = await setCvType(auth.user.id, id, parsed.data.cvType);
    if (!typed.ok) return NextResponse.json({ error: "CV not found." }, { status: 404 });
    return NextResponse.json({ cv: typed.cv });
  }
  const cv = await getCv(auth.user.id, id);
  if (!cv) return NextResponse.json({ error: "CV not found." }, { status: 404 });
  return NextResponse.json({ cv });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const deleted = await deleteCv(auth.user.id, id);
  if (!deleted) return NextResponse.json({ error: "CV not found." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}

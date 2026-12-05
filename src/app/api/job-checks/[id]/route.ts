import { NextResponse } from "next/server";
import { deleteJobCheck, getJobCheck } from "@/lib/cv/job-checks";
import { requireApiUser } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const check = await getJobCheck(auth.user.id, id);
  if (!check) return NextResponse.json({ error: "Job check not found." }, { status: 404 });
  return NextResponse.json({ check });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const deleted = await deleteJobCheck(auth.user.id, id);
  if (!deleted) return NextResponse.json({ error: "Job check not found." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}

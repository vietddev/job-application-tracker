import { NextResponse } from "next/server";
import { rerunJobCheck } from "@/lib/cv/job-checks";
import { requireApiUser } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const result = await rerunJobCheck(auth.user.id, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ check: result.check });
}

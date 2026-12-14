import { NextResponse } from "next/server";
import { createJobCheck } from "@/lib/cv/job-checks";
import { readJson, requireApiUser } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const { id } = await context.params;
  const result = await createJobCheck(auth.user.id, id, await readJson(request));
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    details: result.details,
    fixes: result.fixes,
    role: result.role,
    company: result.company,
    check: result.check,
  });
}

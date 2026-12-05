import { NextResponse } from "next/server";
import { getCv } from "@/lib/cv/files";
import { jdScoreFromCv } from "@/lib/cv/score-jd";
import { readJson, requireApiUser } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const { id } = await context.params;
  const cv = await getCv(auth.user.id, id);
  const result = jdScoreFromCv(cv, await readJson(request));
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    details: result.details,
    fixes: result.fixes,
    role: result.role,
    company: result.company,
  });
}

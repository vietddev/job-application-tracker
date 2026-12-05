import { NextResponse } from "next/server";
import { getCv } from "@/lib/cv/files";
import { createJobCheck } from "@/lib/cv/job-checks";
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

  const check = await createJobCheck(auth.user.id, id, {
    jobTitle: result.role,
    company: result.company,
    jobDescription: result.jobDescription,
    score: result.details.score,
    details: result.details,
    fixes: result.fixes,
  });
  if (!check) {
    return NextResponse.json({ error: "CV not found." }, { status: 404 });
  }

  return NextResponse.json({
    details: result.details,
    fixes: result.fixes,
    role: result.role,
    company: result.company,
    check,
  });
}

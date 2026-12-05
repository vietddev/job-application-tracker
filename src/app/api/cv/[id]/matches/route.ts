import { NextResponse } from "next/server";
import { getCv } from "@/lib/cv/files";
import { listJobChecks } from "@/lib/cv/job-checks";
import { requireApiUser } from "@/lib/http";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const cv = await getCv(auth.user.id, id);
  if (!cv) return NextResponse.json({ error: "CV not found." }, { status: 404 });
  const checks = await listJobChecks(auth.user.id, id);
  return NextResponse.json({ checks });
}

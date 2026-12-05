import { NextResponse } from "next/server";
import { importApplications, importRequestSchema } from "@/lib/import-applications";
import { readJson, requireApiUser } from "@/lib/http";
import { zodMessage } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const parsed = importRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  const result = await importApplications(auth.user.id, parsed.data.rows);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
  });
}

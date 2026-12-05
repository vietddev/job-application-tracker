import { NextResponse } from "next/server";
import { createApplication, listApplications } from "@/lib/applications";
import { parseFilters } from "@/lib/filters";
import { readJson, requireApiUser } from "@/lib/http";
import { applicationSchema, zodMessage } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const url = new URL(request.url);
  const sp = Object.fromEntries(url.searchParams.entries());
  const applications = await listApplications(auth.user.id, parseFilters(sp));
  return NextResponse.json({ applications });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const parsed = applicationSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  const application = await createApplication(auth.user.id, parsed.data);
  return NextResponse.json({ application }, { status: 201 });
}

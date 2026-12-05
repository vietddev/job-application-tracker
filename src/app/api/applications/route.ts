import { NextResponse } from "next/server";
import { createApplication, listApplications } from "@/lib/applications";
import { parseFilters } from "@/lib/filters";
import { readJson, requireApiUser } from "@/lib/http";
import { ResumeAccessError } from "@/lib/resume/access";
import { applicationFormSchema, zodMessage } from "@/lib/validators";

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

  const parsed = applicationFormSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  try {
    const application = await createApplication(auth.user.id, parsed.data, {
      jobDescription: parsed.data.jobDescription,
      resumeId: parsed.data.resumeId,
    });
    return NextResponse.json({ application }, { status: 201 });
  } catch (error) {
    if (error instanceof ResumeAccessError) {
      return NextResponse.json({ error: "Resume not found." }, { status: 404 });
    }
    throw error;
  }
}

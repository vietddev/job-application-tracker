import { NextResponse } from "next/server";
import {
  deleteApplication,
  updateApplication,
  updateApplicationStage,
} from "@/lib/applications";
import { readJson, requireApiUser } from "@/lib/http";
import { applicationSchema, stageSchema, zodMessage } from "@/lib/validators";

type Context = { params: Promise<{ id: string }> };

function isStageOnly(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const keys = Object.keys(body);
  return keys.length === 1 && keys[0] === "stage";
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const { id } = await context.params;
  const body = await readJson(request);

  if (isStageOnly(body)) {
    const parsed = stageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
    }
    const application = await updateApplicationStage(auth.user.id, id, parsed.data.stage);
    if (!application) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }
    return NextResponse.json({ application });
  }

  const parsed = applicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }
  const application = await updateApplication(auth.user.id, id, parsed.data);
  if (!application) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }
  return NextResponse.json({ application });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const { id } = await context.params;
  const deleted = await deleteApplication(auth.user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}

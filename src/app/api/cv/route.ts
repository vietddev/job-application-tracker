import { Prisma } from "@/generated/prisma/client";
import { NextResponse } from "next/server";
import { toApplicationDTO } from "@/lib/applications";
import { chosenCvType } from "@/lib/cv/cv-type";
import { createCvFromUpload } from "@/lib/cv/files";
import { CV_TOO_LARGE_MESSAGE, MAX_CV_BYTES } from "@/lib/cv/limits";
import { requireApiUser } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/** Just under Vercel's 4.5 MB function payload cap, above a 4 MB file plus multipart overhead. */
const MAX_REQUEST_BYTES = Math.floor(4.5 * 1024 * 1024);

function bodyTooLarge(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return /body|too large|payload|entity|size limit/.test(message);
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: CV_TOO_LARGE_MESSAGE }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch (error) {
    if (bodyTooLarge(error)) {
      return NextResponse.json({ error: CV_TOO_LARGE_MESSAGE }, { status: 413 });
    }
    return NextResponse.json({ error: "Upload a PDF or DOCX." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF or DOCX." }, { status: 400 });
  }
  if (file.size > MAX_CV_BYTES) {
    return NextResponse.json({ error: CV_TOO_LARGE_MESSAGE }, { status: 413 });
  }

  const applicationIdValue = form.get("applicationId");
  const applicationId = typeof applicationIdValue === "string" ? applicationIdValue.trim() : "";
  if (applicationId) {
    const owned = await prisma.application.findFirst({
      where: { id: applicationId, userId: auth.user.id },
      select: { id: true },
    });
    if (!owned) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }
  }

  const nameValue = form.get("name");
  const typeValue = form.get("cvType");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const created = await createCvFromUpload(auth.user.id, {
    filename: file.name || "cv",
    bytes,
    name: typeof nameValue === "string" ? nameValue : undefined,
    cvType: chosenCvType(typeof typeValue === "string" ? typeValue : null),
  });
  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  if (!applicationId) {
    return NextResponse.json({ cv: created.cv }, { status: 201 });
  }

  await prisma.application.updateMany({
    where: { id: applicationId, userId: auth.user.id },
    data: {
      cvFileId: created.cv.id,
      matchScore: null,
      matchDetails: Prisma.DbNull,
      matchCheckedAt: null,
    },
  });
  const row = await prisma.application.findFirst({
    where: { id: applicationId, userId: auth.user.id },
  });
  return NextResponse.json(
    { cv: created.cv, application: row ? toApplicationDTO(row) : null },
    { status: 201 },
  );
}

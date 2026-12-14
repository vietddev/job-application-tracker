import { NextResponse } from "next/server";
import { detectCvType } from "@/lib/cv/cv-type";
import { extractCv } from "@/lib/cv/extract";
import { CV_TOO_LARGE_MESSAGE, MAX_CV_BYTES } from "@/lib/cv/limits";
import { requireApiUser } from "@/lib/http";

export const runtime = "nodejs";

const MAX_REQUEST_BYTES = Math.floor(4.5 * 1024 * 1024);

/** Read a file and return Harbor's guess (Tech or Regular). Nothing is stored. */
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
  } catch {
    return NextResponse.json({ error: "Upload a PDF or DOCX." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF or DOCX." }, { status: 400 });
  }
  if (file.size > MAX_CV_BYTES) {
    return NextResponse.json({ error: CV_TOO_LARGE_MESSAGE }, { status: 413 });
  }

  const extracted = await extractCv(file.name || "cv", new Uint8Array(await file.arrayBuffer()));
  if (!extracted.ok) return NextResponse.json({ error: extracted.error }, { status: 400 });
  return NextResponse.json({ cvType: detectCvType(extracted.document.text) });
}

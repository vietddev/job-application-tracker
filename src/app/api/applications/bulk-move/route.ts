import { NextResponse } from "next/server";
import { moveApplications } from "@/lib/applications";
import { bulkMoveSchema } from "@/lib/bulk-move";
import { readJson, requireApiUser } from "@/lib/http";
import { zodMessage } from "@/lib/validators";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;

  const input = bulkMoveSchema.safeParse(await readJson(request));
  if (!input.success) {
    return NextResponse.json({ error: zodMessage(input.error) }, { status: 400 });
  }
  const undo = await moveApplications(auth.user.id, input.data);
  if (!undo) {
    return NextResponse.json({
      error: "The selection has changed. Nothing moved. Review the refreshed list and try again.",
    }, { status: 409 });
  }
  return NextResponse.json({ moved: undo.changes.length, undo });
}

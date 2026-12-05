import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/http";
import { checkApplicationMatch } from "@/lib/match";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  const { id } = await context.params;

  try {
    const result = await checkApplicationMatch(auth.user.id, id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ application: result.application, note: result.note });
  } catch (error) {
    console.error("Match check failed:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json(
      { error: "Couldn't check match. Nothing was changed." },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { PublicUser } from "@/lib/types";

export async function requireApiUser(): Promise<
  { user: PublicUser; response: null } | { user: null; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user, response: null };
}

export async function readJson(request: Request) {
  try {
    return (await request.json()) as unknown;
  } catch {
    return null;
  }
}

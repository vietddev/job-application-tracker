import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth";
import { readJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import {
  LOGIN_RETRY_MINUTES,
  clearLoginFailures,
  clientIp,
  loginBlocked,
  recordLoginFailure,
} from "@/lib/rate-limit";
import { loginSchema, zodMessage } from "@/lib/validators";

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: zodMessage(parsed.error) }, { status: 400 });
  }

  const { email, password } = parsed.data;
  const ip = clientIp(request);
  if (await loginBlocked(email, ip)) {
    return NextResponse.json(
      { error: `Too many sign-in attempts. Try again in ${LOGIN_RETRY_MINUTES} minutes.` },
      { status: 429, headers: { "Retry-After": String(LOGIN_RETRY_MINUTES * 60) } },
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !valid) {
    await recordLoginFailure(email, ip);
    return NextResponse.json(
      { error: "Email or password is incorrect." },
      { status: 401 },
    );
  }

  await clearLoginFailures(email, ip);
  await createSession(user.id);
  return NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name },
  });
}

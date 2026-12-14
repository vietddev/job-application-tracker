import "server-only";

import { createHash } from "node:crypto";
import { isDemoEmail } from "@/lib/demo";
import { prisma } from "@/lib/prisma";

const WINDOW_MS = 15 * 60 * 1000;
/** Failed sign-ins allowed per email, and per IP, inside the window. */
export const LOGIN_LIMITS = { email: 5, ip: 20 } as const;
const KEEP_MS = 24 * 60 * 60 * 1000;

function hashKey(kind: "email" | "ip", value: string) {
  return createHash("sha256").update(`${kind}:${value.trim().toLowerCase()}`).digest("hex");
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Stored in Postgres rather than memory: serverless instances don't share memory,
 * so an in-process counter would reset on every cold start.
 */
export async function loginBlocked(email: string, ip: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    prisma.loginAttempt.count({ where: { keyHash: hashKey("email", email), createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { keyHash: hashKey("ip", ip), createdAt: { gte: since } } }),
  ]);
  // The demo password is public, so locking its email would only let anyone lock everyone else out.
  const emailLimited = !isDemoEmail(email) && byEmail >= LOGIN_LIMITS.email;
  return emailLimited || byIp >= LOGIN_LIMITS.ip;
}

export async function recordLoginFailure(email: string, ip: string) {
  await prisma.$transaction([
    prisma.loginAttempt.createMany({
      data: [{ keyHash: hashKey("email", email) }, { keyHash: hashKey("ip", ip) }],
    }),
    prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_MS) } } }),
  ]);
}

/** A successful sign-in clears that email's failures (not the IP's). */
export async function clearLoginFailures(email: string) {
  await prisma.loginAttempt.deleteMany({ where: { keyHash: hashKey("email", email) } });
}

export const LOGIN_RETRY_MINUTES = WINDOW_MS / 60_000;

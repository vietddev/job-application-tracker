import "server-only";

import { createHash } from "node:crypto";
import { isDemoEmail } from "@/lib/demo";
import { prisma } from "@/lib/prisma";

const WINDOW_MS = 15 * 60 * 1000;
/** Limit one account on this network and the combined traffic from this IP. */
export const LOGIN_LIMITS = { pair: 5, ip: 20 } as const;
const KEEP_MS = 24 * 60 * 60 * 1000;

function hashKey(kind: "pair" | "ip", value: string) {
  return createHash("sha256").update(`${kind}:${value.trim().toLowerCase()}`).digest("hex");
}

function pairKey(email: string, ip: string) {
  return hashKey("pair", JSON.stringify([email.trim(), ip.trim()]));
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
  const [byPair, byIp] = await Promise.all([
    prisma.loginAttempt.count({ where: { keyHash: pairKey(email, ip), createdAt: { gte: since } } }),
    prisma.loginAttempt.count({ where: { keyHash: hashKey("ip", ip), createdAt: { gte: since } } }),
  ]);
  return (!isDemoEmail(email) && byPair >= LOGIN_LIMITS.pair) || byIp >= LOGIN_LIMITS.ip;
}

export async function recordLoginFailure(email: string, ip: string) {
  await prisma.$transaction([
    prisma.loginAttempt.createMany({
      data: [{ keyHash: pairKey(email, ip) }, { keyHash: hashKey("ip", ip) }],
    }),
    prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_MS) } } }),
  ]);
}

export async function clearLoginFailures(email: string, ip: string) {
  await prisma.loginAttempt.deleteMany({ where: { keyHash: pairKey(email, ip) } });
}

export const LOGIN_RETRY_MINUTES = WINDOW_MS / 60_000;

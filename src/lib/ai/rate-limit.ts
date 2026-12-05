import { prisma } from "@/lib/prisma";

export const DEFAULT_DAILY_AI_LIMIT = 30;

export function dailyAiLimit(raw = process.env.AI_DAILY_LIMIT) {
  if (raw == null || raw.trim() === "") return DEFAULT_DAILY_AI_LIMIT;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 10_000) return DEFAULT_DAILY_AI_LIMIT;
  return value;
}

export function utcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function nextUsage(count: number, limit: number) {
  if (count >= limit) return { allowed: false as const, count };
  return { allowed: true as const, count: count + 1 };
}

export async function consumeAiCall(
  userId: string,
  options?: { now?: Date; limit?: number },
): Promise<
  | { ok: true; limit: number; remaining: number }
  | { ok: false; limit: number; remaining: 0 }
> {
  const limit = options?.limit ?? dailyAiLimit();
  const day = utcDay(options?.now ?? new Date());

  return prisma.$transaction(async (tx) => {
    await tx.aiUsage.upsert({
      where: { userId_day: { userId, day } },
      create: { userId, day, count: 0 },
      update: {},
    });
    const updated = await tx.aiUsage.updateMany({
      where: { userId, day, count: { lt: limit } },
      data: { count: { increment: 1 } },
    });
    if (updated.count !== 1) return { ok: false as const, limit, remaining: 0 };
    const row = await tx.aiUsage.findUnique({ where: { userId_day: { userId, day } } });
    const count = row?.count ?? limit;
    return { ok: true as const, limit, remaining: Math.max(0, limit - count) };
  });
}

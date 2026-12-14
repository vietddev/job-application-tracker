import { listApplications } from "@/lib/applications";
import { prisma } from "@/lib/prisma";
import { EMPTY_FILTERS, STAGES, type ApplicationDTO, type Stage } from "@/lib/types";

export type DashboardStats = {
  total: number;
  counts: Record<Stage, number>;
  submitted: number;
  inProgress: number;
  responseRate: number | null;
  offerRate: number | null;
  monthly: { key: string; label: string; count: number }[];
  recent: ApplicationDTO[];
};

function monthBuckets(count: number, now = new Date()) {
  const buckets: { key: string; label: string }[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    buckets.push({
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
    });
  }
  return buckets;
}

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const rows = await prisma.application.findMany({
    where: { userId },
    select: { stage: true, dateApplied: true },
  });

  const counts = Object.fromEntries(STAGES.map((stage) => [stage, 0])) as Record<Stage, number>;
  for (const row of rows) counts[row.stage] += 1;

  const submitted = rows.length - counts.WISHLIST;
  const responded = counts.INTERVIEWING + counts.OFFER + counts.REJECTED;
  const responseRate = submitted === 0 ? null : responded / submitted;
  const offerRate = submitted === 0 ? null : counts.OFFER / submitted;

  const buckets = monthBuckets(6);
  // Wishlist items haven't been sent, so they never count as applications.
  const applied = rows.filter((row) => row.stage !== "WISHLIST" && row.dateApplied);
  const monthly = buckets.map((bucket) => ({
    ...bucket,
    count: applied.filter((row) => row.dateApplied?.toISOString().slice(0, 7) === bucket.key).length,
  }));

  const recent = (await listApplications(userId, EMPTY_FILTERS))
    .filter((application) => application.stage !== "WISHLIST")
    .slice(0, 5);

  return {
    total: rows.length,
    counts,
    submitted,
    inProgress: counts.APPLIED + counts.INTERVIEWING,
    responseRate,
    offerRate,
    monthly,
    recent,
  };
}

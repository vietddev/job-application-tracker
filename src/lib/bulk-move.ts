import { z } from "zod";
import { todayInputValue } from "@/lib/format";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";
import { parseISODate } from "@/lib/validators";

export const MAX_BULK_MOVE = 10_000;

// The application date is a calendar date. Subtract whole days from Helsinki's
// date in UTC so daylight saving changes never shift the cutoff.
export function beforeDate(days: number, today = todayInputValue()) {
  const date = parseISODate(today);
  if (!date || !Number.isInteger(days) || days < 0 || days > 365_000) return "";
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

export function daysBefore(date: string, today: string) {
  const start = parseISODate(date);
  const end = parseISODate(today);
  if (!start || !end || date > today) return "";
  return String((end.getTime() - start.getTime()) / 86_400_000);
}

export function matchesMove(
  item: Pick<ApplicationDTO, "dateApplied" | "stage">,
  from: Stage | "ALL",
  to: Stage,
  before: string,
) {
  return item.dateApplied !== null && item.dateApplied < before && item.stage !== to &&
    (from === "ALL" || item.stage === from);
}

const change = z.object({
  id: z.string().min(1).max(200),
  updatedAt: z.iso.datetime(),
  from: z.enum(STAGES),
  to: z.enum(STAGES),
}).refine((value) => value.from !== value.to, "Choose a different destination stage.");

export const bulkMoveSchema = z.object({
  before: z.iso.date().refine((date) => !!parseISODate(date) && date <= todayInputValue(),
    "Choose a valid cutoff no later than today."),
  changes: z.array(change).min(1).max(MAX_BULK_MOVE).refine(
    (rows) => new Set(rows.map(({ id }) => id)).size === rows.length,
    "Each application can only appear once.",
  ),
});

export type BulkMove = z.infer<typeof bulkMoveSchema>;

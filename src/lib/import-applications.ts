import "server-only";

import { z } from "zod";
import { MAX_IMPORT_ROWS } from "@/lib/csv/parse-csv";
import { toApplicationInput } from "@/lib/csv/rows";
import { prisma } from "@/lib/prisma";
import { moneyToDecimalString } from "@/lib/salary";
import { parseISODate, type ApplicationInput } from "@/lib/validators";

const importRowSchema = z.object({
  index: z.number().int().nonnegative(),
  action: z.enum(["import", "update", "skip"]),
  existingId: z.string().trim().min(1).max(200).nullable(),
  company: z.string().max(300),
  role: z.string().max(300),
  jobUrl: z.string().max(800),
  dateApplied: z.string().max(100),
  salary: z.string().max(120),
  notes: z.string().max(20_000),
  stage: z.string().max(80),
});

export const importRequestSchema = z.object({
  rows: z.array(importRowSchema).max(MAX_IMPORT_ROWS, `Import up to ${MAX_IMPORT_ROWS} rows at a time.`),
});

type ImportRow = z.infer<typeof importRowSchema>;

class NotOwnedError extends Error {
  constructor() {
    super("Application is not owned by this user");
    this.name = "NotOwnedError";
  }
}

function utcToday() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Re-validate every row and write only this user's applications.
 * A failed ownership check rolls the whole import back.
 */
export async function importApplications(userId: string, rows: ImportRow[]) {
  const today = utcToday();
  const prepared: Array<
    | { action: "skip" }
    | { action: "import"; value: ApplicationInput }
    | { action: "update"; existingId: string; value: ApplicationInput }
  > = [];

  for (const row of rows) {
    if (row.action === "skip") {
      prepared.push({ action: "skip" });
      continue;
    }
    const normalized = toApplicationInput(row, today);
    if (!normalized.ok) {
      return { ok: false as const, status: 400, error: `Row ${row.index + 1}: ${normalized.message}` };
    }
    if (row.action === "update") {
      if (!row.existingId) {
        return {
          ok: false as const,
          status: 400,
          error: `Row ${row.index + 1} is set to update, but no application was selected.`,
        };
      }
      prepared.push({ action: "update", existingId: row.existingId, value: normalized.value });
    } else {
      prepared.push({ action: "import", value: normalized.value });
    }
  }

  try {
    const counts = await prisma.$transaction(
      async (tx) => {
        let imported = 0;
        let updated = 0;
        let skipped = 0;
        for (const item of prepared) {
          if (item.action === "skip") {
            skipped += 1;
            continue;
          }
          const dateApplied = parseISODate(item.value.dateApplied);
          if (!dateApplied) {
            throw new Error("Invalid date");
          }
          const data = {
            company: item.value.company,
            role: item.value.role,
            jobUrl: item.value.jobUrl,
            dateApplied,
            salaryMin: moneyToDecimalString(item.value.salaryMin),
            salaryMax: moneyToDecimalString(item.value.salaryMax),
            salaryPeriod: item.value.salaryPeriod,
            notes: item.value.notes,
            stage: item.value.stage,
          };
          if (item.action === "update") {
            const result = await tx.application.updateMany({
              where: { id: item.existingId, userId },
              data,
            });
            if (result.count !== 1) throw new NotOwnedError();
            updated += 1;
          } else {
            await tx.application.create({ data: { userId, ...data } });
            imported += 1;
          }
        }
        return { imported, updated, skipped };
      },
      { timeout: 20_000 },
    );
    return { ok: true as const, ...counts };
  } catch (error) {
    if (error instanceof NotOwnedError) {
      return {
        ok: false as const,
        status: 400,
        error: "One of those updates doesn't match an application on your account.",
      };
    }
    throw error;
  }
}

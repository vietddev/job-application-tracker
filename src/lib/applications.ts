import { Prisma } from "@/generated/prisma/client";
import type { BulkMove } from "@/lib/bulk-move";
import { resolveCvLink } from "@/lib/cv/link";
import { parseMatchDetails } from "@/lib/cv/job-match";
import { todayInputValue } from "@/lib/format";
import { salaryOverlaps } from "@/lib/filters";
import { prisma } from "@/lib/prisma";
import { decimalToNumber, moneyToDecimalString, type SalaryPeriod } from "@/lib/salary";
import type { ApplicationDTO, Filters, Stage } from "@/lib/types";
import { parseISODate, type ApplicationInput } from "@/lib/validators";

type ApplicationRow = {
  id: string;
  company: string;
  role: string;
  jobUrl: string | null;
  dateApplied: Date | null;
  salaryMin: { toString(): string } | number | null;
  salaryMax: { toString(): string } | number | null;
  salaryPeriod: SalaryPeriod;
  notes: string;
  stage: Stage;
  jobDescription: string | null;
  cvFileId: string | null;
  matchScore: number | null;
  matchDetails: Prisma.JsonValue;
  matchCheckedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toApplicationDTO(row: ApplicationRow): ApplicationDTO {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    jobUrl: row.jobUrl,
    dateApplied: row.dateApplied ? row.dateApplied.toISOString().slice(0, 10) : null,
    salaryMin: decimalToNumber(row.salaryMin),
    salaryMax: decimalToNumber(row.salaryMax),
    salaryPeriod: row.salaryPeriod,
    notes: row.notes,
    stage: row.stage,
    jobDescription: row.jobDescription,
    cvFileId: row.cvFileId,
    matchScore: row.matchScore,
    matchDetails: parseMatchDetails(row.matchDetails),
    matchCheckedAt: row.matchCheckedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Null stays null (no date yet); anything else must be a real calendar date. */
export function toDateOrNull(value: string | null) {
  if (value == null) return null;
  const date = parseISODate(value);
  if (!date) throw new Error("Invalid date");
  return date;
}

function toDTO(row: ApplicationRow) {
  return toApplicationDTO(row);
}

export type ApplicationExtras = {
  jobDescription: string;
  cvFileId: string | null;
};

function filterNumbers(filters: Filters) {
  const salaryMin = filters.salaryMin === "" ? null : Number(filters.salaryMin);
  const salaryMax = filters.salaryMax === "" ? null : Number(filters.salaryMax);
  return {
    salaryMin: salaryMin != null && Number.isFinite(salaryMin) ? salaryMin : null,
    salaryMax: salaryMax != null && Number.isFinite(salaryMax) ? salaryMax : null,
  };
}

function salaryData(input: ApplicationInput) {
  return {
    salaryMin: moneyToDecimalString(input.salaryMin),
    salaryMax: moneyToDecimalString(input.salaryMax),
    salaryPeriod: input.salaryPeriod,
  };
}

export async function listApplicationIdentities(userId: string) {
  return prisma.application.findMany({
    where: { userId },
    select: { id: true, company: true, role: true },
    orderBy: { updatedAt: "desc" },
  });
}

export async function listApplications(userId: string, filters: Filters) {
  const where: Prisma.ApplicationWhereInput = { userId };

  if (filters.stage) where.stage = filters.stage;

  if (filters.q) {
    where.OR = [
      { company: { contains: filters.q, mode: "insensitive" } },
      { role: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  if (filters.from || filters.to) {
    const dateApplied: Prisma.DateTimeFilter = {};
    if (filters.from) {
      const from = parseISODate(filters.from);
      if (from) dateApplied.gte = from;
    }
    if (filters.to) {
      const to = parseISODate(filters.to);
      if (to) dateApplied.lte = to;
    }
    where.dateApplied = dateApplied;
  }

  const rows = await prisma.application.findMany({
    where,
    orderBy: [{ dateApplied: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  });

  const { salaryMin, salaryMax } = filterNumbers(filters);
  return rows
    .map(toDTO)
    .filter((row) =>
      salaryOverlaps(
        row.salaryMin,
        row.salaryMax,
        salaryMin,
        salaryMax,
        row.salaryPeriod,
        filters.salaryPeriod,
      ),
    );
}

export async function createApplication(
  userId: string,
  input: ApplicationInput,
  extras?: ApplicationExtras,
) {
  const dateApplied = toDateOrNull(input.dateApplied);
  const link = extras ? await resolveCvLink(userId, extras.cvFileId) : null;

  const row = await prisma.application.create({
    data: {
      userId,
      company: input.company,
      role: input.role,
      jobUrl: input.jobUrl,
      dateApplied,
      ...salaryData(input),
      notes: input.notes,
      stage: input.stage,
      jobDescription: extras?.jobDescription.trim() ? extras.jobDescription.trim() : null,
      cvFileId: link,
    },
  });
  return toDTO(row);
}

async function owned(userId: string, id: string) {
  return prisma.application.findFirst({ where: { id, userId } });
}

type ApplicationEdit = Prisma.ApplicationUncheckedUpdateManyInput & {
  role: string;
  jobDescription?: string | null;
  cvFileId?: string | null;
};

/** Compare scoring inputs at write time. CSV updates leave the CV and posting untouched. */
export async function saveApplicationEdit(
  db: Pick<Prisma.TransactionClient, "application">,
  userId: string,
  id: string,
  data: ApplicationEdit,
) {
  const { role, jobDescription, cvFileId } = data;
  const preserved = await db.application.updateMany({
    where: { id, userId, role, jobDescription, cvFileId },
    data,
  });
  if (preserved.count) return preserved;
  return db.application.updateMany({
    where: { id, userId },
    data: { ...data, matchScore: null, matchDetails: Prisma.DbNull, matchCheckedAt: null },
  });
}

export async function updateApplication(
  userId: string,
  id: string,
  input: ApplicationInput,
  extras?: ApplicationExtras,
) {
  const dateApplied = toDateOrNull(input.dateApplied);

  const data: ApplicationEdit = {
    company: input.company,
    role: input.role,
    jobUrl: input.jobUrl,
    dateApplied,
    ...salaryData(input),
    notes: input.notes,
    stage: input.stage,
  };

  if (extras) {
    data.cvFileId = await resolveCvLink(userId, extras.cvFileId);
    data.jobDescription = extras.jobDescription.trim() || null;
  }

  const result = await saveApplicationEdit(prisma, userId, id, data);
  if (result.count !== 1) return null;
  const row = await owned(userId, id);
  return row ? toDTO(row) : null;
}

export async function getApplication(userId: string, id: string) {
  const row = await owned(userId, id);
  return row ? toDTO(row) : null;
}

/** Today's calendar date in Helsinki, as a UTC-midnight Date for the DATE column. */
function helsinkiToday() {
  return parseISODate(todayInputValue());
}

export async function updateApplicationStage(userId: string, id: string, stage: Stage) {
  const current = await owned(userId, id);
  if (!current) return null;
  // Dragging an undated card off Wishlist means "I applied today". Undated imports in other stages keep no date.
  const stampToday = current.stage === "WISHLIST" && stage !== "WISHLIST" && current.dateApplied == null;
  const result = await prisma.application.updateMany({
    where: { id, userId },
    data: stampToday ? { stage, dateApplied: helsinkiToday() } : { stage },
  });
  if (result.count !== 1) return null;
  const row = await owned(userId, id);
  return row ? toDTO(row) : null;
}

class StaleMoveError extends Error {}

/** Apply only the reviewed versions. A concurrent edit rolls back the entire selection. */
export async function moveApplications(userId: string, { before, changes }: BulkMove) {
  const cutoff = parseISODate(before);
  if (!cutoff) return null;
  const byId = new Map(changes.map((item) => [item.id, item]));
  const groups = new Map<Stage, BulkMove["changes"]>();
  for (const change of changes) {
    const group = groups.get(change.to) ?? [];
    group.push(change);
    groups.set(change.to, group);
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const undo: BulkMove["changes"] = [];
      // Bound the size of each SQL predicate, including mixed-stage undo.
      for (const [stage, group] of groups) {
        for (let start = 0; start < group.length; start += 200) {
          const batch = group.slice(start, start + 200);
          const moved = await tx.application.updateManyAndReturn({
            where: {
              userId,
              dateApplied: { lt: cutoff },
              OR: batch.map(({ id, from, updatedAt }) => ({ id, stage: from, updatedAt })),
            },
            data: { stage },
            select: { id: true, updatedAt: true },
          });
          if (moved.length !== batch.length) throw new StaleMoveError();
          for (const row of moved) {
            undo.push({
              id: row.id, from: stage, to: byId.get(row.id)!.from, updatedAt: row.updatedAt.toISOString(),
            });
          }
        }
      }
      return { before, changes: undo };
    }, { timeout: 20_000 });
  } catch (error) {
    if (error instanceof StaleMoveError) return null;
    throw error;
  }
}

export async function deleteApplication(userId: string, id: string) {
  const result = await prisma.application.deleteMany({ where: { id, userId } });
  return result.count === 1;
}

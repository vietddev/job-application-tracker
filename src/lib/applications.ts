import type { Prisma } from "@/generated/prisma/client";
import { salaryOverlaps } from "@/lib/filters";
import { prisma } from "@/lib/prisma";
import type { ApplicationDTO, Filters, Stage } from "@/lib/types";
import { parseISODate, type ApplicationInput } from "@/lib/validators";

function toDTO(row: {
  id: string;
  company: string;
  role: string;
  jobUrl: string | null;
  dateApplied: Date;
  salaryMin: number | null;
  salaryMax: number | null;
  notes: string;
  stage: Stage;
  createdAt: Date;
  updatedAt: Date;
}): ApplicationDTO {
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    jobUrl: row.jobUrl,
    dateApplied: row.dateApplied.toISOString().slice(0, 10),
    salaryMin: row.salaryMin,
    salaryMax: row.salaryMax,
    notes: row.notes,
    stage: row.stage,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function filterNumbers(filters: Filters) {
  const salaryMin = filters.salaryMin === "" ? null : Number(filters.salaryMin);
  const salaryMax = filters.salaryMax === "" ? null : Number(filters.salaryMax);
  return { salaryMin, salaryMax };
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
    orderBy: [{ dateApplied: "desc" }, { createdAt: "desc" }],
  });

  const { salaryMin, salaryMax } = filterNumbers(filters);
  return rows
    .filter((row) => salaryOverlaps(row.salaryMin, row.salaryMax, salaryMin, salaryMax))
    .map(toDTO);
}

export async function createApplication(userId: string, input: ApplicationInput) {
  const dateApplied = parseISODate(input.dateApplied);
  if (!dateApplied) throw new Error("Invalid date");

  const row = await prisma.application.create({
    data: {
      userId,
      company: input.company,
      role: input.role,
      jobUrl: input.jobUrl,
      dateApplied,
      salaryMin: input.salaryMin,
      salaryMax: input.salaryMax,
      notes: input.notes,
      stage: input.stage,
    },
  });
  return toDTO(row);
}

async function owned(userId: string, id: string) {
  return prisma.application.findFirst({ where: { id, userId } });
}

export async function updateApplication(
  userId: string,
  id: string,
  input: ApplicationInput,
) {
  const dateApplied = parseISODate(input.dateApplied);
  if (!dateApplied) throw new Error("Invalid date");

  const result = await prisma.application.updateMany({
    where: { id, userId },
    data: {
      company: input.company,
      role: input.role,
      jobUrl: input.jobUrl,
      dateApplied,
      salaryMin: input.salaryMin,
      salaryMax: input.salaryMax,
      notes: input.notes,
      stage: input.stage,
    },
  });
  if (result.count !== 1) return null;
  const row = await owned(userId, id);
  return row ? toDTO(row) : null;
}

export async function updateApplicationStage(userId: string, id: string, stage: Stage) {
  const result = await prisma.application.updateMany({
    where: { id, userId },
    data: { stage },
  });
  if (result.count !== 1) return null;
  const row = await owned(userId, id);
  return row ? toDTO(row) : null;
}

export async function deleteApplication(userId: string, id: string) {
  const result = await prisma.application.deleteMany({ where: { id, userId } });
  return result.count === 1;
}

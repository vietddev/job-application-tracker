import { Prisma } from "@/generated/prisma/client";
import { parseMatchDetails } from "@/lib/ats/score";
import { salaryOverlaps } from "@/lib/filters";
import { prisma } from "@/lib/prisma";
import { ResumeAccessError, authorizeResumeLink } from "@/lib/resume/access";
import type { ApplicationDTO, Filters, Stage } from "@/lib/types";
import { parseISODate, type ApplicationInput } from "@/lib/validators";

type ApplicationRow = {
  id: string;
  company: string;
  role: string;
  jobUrl: string | null;
  dateApplied: Date;
  salaryMin: number | null;
  salaryMax: number | null;
  notes: string;
  stage: Stage;
  jobDescription: string | null;
  resumeId: string | null;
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
    dateApplied: row.dateApplied.toISOString().slice(0, 10),
    salaryMin: row.salaryMin,
    salaryMax: row.salaryMax,
    notes: row.notes,
    stage: row.stage,
    jobDescription: row.jobDescription,
    resumeId: row.resumeId,
    matchScore: row.matchScore,
    matchDetails: parseMatchDetails(row.matchDetails),
    matchCheckedAt: row.matchCheckedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toDTO(row: ApplicationRow) {
  return toApplicationDTO(row);
}

export type ApplicationExtras = {
  jobDescription: string;
  resumeId: string | null;
};

async function resolveResumeLink(userId: string, resumeId: string | null) {
  if (resumeId == null || resumeId === "") return null;
  const resume = await prisma.resume.findFirst({
    where: { id: resumeId, userId },
    select: { id: true, userId: true },
  });
  const decision = authorizeResumeLink(userId, resumeId, resume);
  if (!decision.ok) throw new ResumeAccessError();
  return decision.resumeId;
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

export async function createApplication(
  userId: string,
  input: ApplicationInput,
  extras?: ApplicationExtras,
) {
  const dateApplied = parseISODate(input.dateApplied);
  if (!dateApplied) throw new Error("Invalid date");
  const link = extras ? await resolveResumeLink(userId, extras.resumeId) : null;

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
      jobDescription: extras?.jobDescription.trim() ? extras.jobDescription.trim() : null,
      resumeId: link,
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
  extras?: ApplicationExtras,
) {
  const dateApplied = parseISODate(input.dateApplied);
  if (!dateApplied) throw new Error("Invalid date");

  const data: Prisma.ApplicationUncheckedUpdateManyInput = {
    company: input.company,
    role: input.role,
    jobUrl: input.jobUrl,
    dateApplied,
    salaryMin: input.salaryMin,
    salaryMax: input.salaryMax,
    notes: input.notes,
    stage: input.stage,
  };

  if (extras) {
    const current = await owned(userId, id);
    if (!current) return null;
    const link = await resolveResumeLink(userId, extras.resumeId);
    const jobDescription = extras.jobDescription.trim() ? extras.jobDescription.trim() : null;
    data.jobDescription = jobDescription;
    data.resumeId = link;
    if ((current.jobDescription ?? null) !== jobDescription || (current.resumeId ?? null) !== link) {
      data.matchScore = null;
      data.matchDetails = Prisma.DbNull;
      data.matchCheckedAt = null;
    }
  }

  const result = await prisma.application.updateMany({
    where: { id, userId },
    data,
  });
  if (result.count !== 1) return null;
  const row = await owned(userId, id);
  return row ? toDTO(row) : null;
}

export async function getApplication(userId: string, id: string) {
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

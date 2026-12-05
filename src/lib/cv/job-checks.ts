import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { readOwnedCv, readOwnedJobCheck } from "@/lib/cv/access";
import { getCv } from "@/lib/cv/files";
import { matchDetailsSchema, type MatchDetails } from "@/lib/cv/job-match";
import { scoreCvAgainstJob, type JdFix } from "@/lib/cv/score-jd";
import { prisma } from "@/lib/prisma";

const storedSchema = z.object({
  match: matchDetailsSchema,
  fixes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      detail: z.string(),
    }),
  ),
});

export type JobCheckDTO = {
  id: string;
  cvFileId: string;
  cvName: string;
  jobTitle: string | null;
  company: string | null;
  jobDescription: string;
  score: number;
  details: MatchDetails;
  fixes: JdFix[];
  createdAt: string;
};

function blankToNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function toDTO(
  row: {
    id: string;
    cvFileId: string;
    jobTitle: string | null;
    company: string | null;
    jobDescription: string;
    score: number;
    details: Prisma.JsonValue;
    createdAt: Date;
  },
  cvName: string,
): JobCheckDTO | null {
  const parsed = storedSchema.safeParse(row.details);
  if (!parsed.success) return null;
  return {
    id: row.id,
    cvFileId: row.cvFileId,
    cvName,
    jobTitle: row.jobTitle,
    company: row.company,
    jobDescription: row.jobDescription,
    score: row.score,
    details: parsed.data.match,
    fixes: parsed.data.fixes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listJobChecks(userId: string, cvFileId?: string) {
  const rows = await prisma.cvJobMatch.findMany({
    where: { userId, ...(cvFileId ? { cvFileId } : {}) },
    orderBy: { createdAt: "desc" },
    include: { cvFile: { select: { id: true, name: true, userId: true } } },
  });
  return rows.flatMap((row) => {
    if (!readOwnedJobCheck(userId, row) || !readOwnedCv(userId, row.cvFile)) return [];
    const dto = toDTO(row, row.cvFile.name);
    return dto ? [dto] : [];
  });
}

export async function getJobCheck(userId: string, id: string) {
  const row = await prisma.cvJobMatch.findFirst({
    where: { id },
    include: { cvFile: { select: { id: true, name: true, userId: true } } },
  });
  if (!readOwnedJobCheck(userId, row) || !row || !readOwnedCv(userId, row.cvFile)) return null;
  return toDTO(row, row.cvFile.name);
}

export async function createJobCheck(
  userId: string,
  cvFileId: string,
  input: {
    jobTitle: string;
    company: string;
    jobDescription: string;
    score: number;
    details: MatchDetails;
    fixes: JdFix[];
  },
) {
  const cv = await prisma.cvFile.findFirst({
    where: { id: cvFileId },
    select: { id: true, userId: true, name: true },
  });
  if (!readOwnedCv(userId, cv) || !cv) return null;
  const row = await prisma.cvJobMatch.create({
    data: {
      userId,
      cvFileId: cv.id,
      jobTitle: blankToNull(input.jobTitle),
      company: blankToNull(input.company),
      jobDescription: input.jobDescription,
      score: input.score,
      details: { match: input.details, fixes: input.fixes } as Prisma.InputJsonValue,
    },
  });
  return toDTO(row, cv.name);
}

export async function deleteJobCheck(userId: string, id: string) {
  const existing = await prisma.cvJobMatch.findFirst({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!readOwnedJobCheck(userId, existing)) return false;
  const result = await prisma.cvJobMatch.deleteMany({ where: { id, userId } });
  return result.count === 1;
}

export async function rerunJobCheck(userId: string, id: string) {
  const row = await prisma.cvJobMatch.findFirst({ where: { id } });
  if (!readOwnedJobCheck(userId, row) || !row) {
    return { ok: false as const, status: 404, error: "Job check not found." };
  }
  const cv = await getCv(userId, row.cvFileId);
  if (!cv) return { ok: false as const, status: 404, error: "Job check not found." };
  const regular = cv.cvType === "REGULAR";
  const scored = scoreCvAgainstJob({
    text: cv.extractedText,
    experienceText: cv.sections.experience.text,
    overallScore: regular ? 0 : (cv.overallScore ?? 0),
    jobDescription: row.jobDescription,
    targetRole: row.jobTitle ?? "",
    regular,
  });
  const updated = await prisma.cvJobMatch.updateMany({
    where: { id, userId },
    data: {
      score: scored.details.score,
      details: { match: scored.details, fixes: scored.fixes } as Prisma.InputJsonValue,
    },
  });
  if (updated.count !== 1) return { ok: false as const, status: 404, error: "Job check not found." };
  const check = await getJobCheck(userId, id);
  if (!check) return { ok: false as const, status: 404, error: "Job check not found." };
  return { ok: true as const, check };
}

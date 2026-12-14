import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { readOwnedCv, readOwnedJobCheck } from "@/lib/cv/access";
import { cvToDTO, lockOwnedCv } from "@/lib/cv/files";
import { matchDetailsSchema, type MatchDetails } from "@/lib/cv/job-match";
import { jdScoreFromCv, scoreCvAgainstJob, type JdFix } from "@/lib/cv/score-jd";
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
  score: number | null;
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
    score: number | null;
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

export async function createJobCheck(userId: string, cvFileId: string, body: unknown) {
  return prisma.$transaction(async (tx) => {
    const cv = await lockOwnedCv(tx, userId, cvFileId);
    if (!cv) return { ok: false as const, status: 404, error: "CV not found." };
    const result = jdScoreFromCv(cvToDTO(cv), body);
    if (!result.ok) return result;
    const row = await tx.cvJobMatch.create({
      data: {
        userId,
        cvFileId,
        jobTitle: blankToNull(result.role),
        company: blankToNull(result.company),
        jobDescription: result.jobDescription,
        score: result.details.score,
        details: { match: result.details, fixes: result.fixes } as Prisma.InputJsonValue,
      },
    });
    return { ...result, check: toDTO(row, cv.name) };
  });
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
  const missing = { ok: false as const, status: 404, error: "Job check not found." };
  const row = await prisma.cvJobMatch.findFirst({ where: { id, userId } });
  if (!row) return missing;
  return prisma.$transaction(async (tx) => {
    const cv = await lockOwnedCv(tx, userId, row.cvFileId);
    if (!cv) return missing;
    const scored = scoreCvAgainstJob({
      text: cv.extractedText,
      experienceText: cvToDTO(cv).sections.experience.text,
      overallScore: cv.overallScore ?? 0,
      jobDescription: row.jobDescription,
      targetRole: row.jobTitle ?? "",
      regular: cv.cvType === "REGULAR",
    });
    const data = {
      score: scored.details.score,
      details: { match: scored.details, fixes: scored.fixes },
    };
    const updated = await tx.cvJobMatch.updateMany({ where: { id, userId, cvFileId: cv.id }, data });
    if (updated.count !== 1) return missing;
    const check = toDTO({ ...row, ...data }, cv.name);
    if (!check) return missing;
    return { ok: true as const, check };
  });
}

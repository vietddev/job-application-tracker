import { Prisma } from "@/generated/prisma/client";
import { ANALYSIS_VERSION, analyzeCvText, type CvAnalysis } from "@/lib/cv/analyze";
import { readOwnedCv } from "@/lib/cv/access";
import { applyCvType, resolveCvType, type CvType } from "@/lib/cv/cv-type";
import { extractCv } from "@/lib/cv/extract";
import { nameFromFilename } from "@/lib/cv/file";
import type { CvIssue } from "@/lib/cv/issues";
import { hasExtractableText, limitedLanguageSupport, parseIssues } from "@/lib/cv/issues";
import type { OverallDetails } from "@/lib/cv/overall";
import { parseOverallDetails } from "@/lib/cv/overall";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";
import type { CvSections } from "@/lib/cv/sections";
import { parseSections } from "@/lib/cv/sections";
import { prisma } from "@/lib/prisma";

export type CvFileDTO = {
  id: string;
  name: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  sections: CvSections;
  issues: CvIssue[];
  overallScore: number | null;
  overallDetails: OverallDetails | null;
  cvType: CvType;
  autoType: boolean;
  detectedType: CvType | null;
  analysisVersion: number;
  createdAt: string;
  updatedAt: string;
};

export type CvSummary = {
  id: string;
  name: string;
  originalFilename: string;
  overallScore: number | null;
  cvType: CvType;
  createdAt: string;
};

type CvRow = {
  id: string;
  userId: string;
  name: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  sections: Prisma.JsonValue;
  issues: Prisma.JsonValue;
  overallScore: number | null;
  overallDetails: Prisma.JsonValue;
  cvType: CvType;
  layoutSignals: Prisma.JsonValue;
  analysisVersion: number;
  autoType: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function validName(name: string) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80) return null;
  return trimmed;
}

export function cvToDTO(row: CvRow): CvFileDTO {
  return {
    id: row.id,
    name: row.name,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    extractedText: row.extractedText,
    sections: parseSections(row.sections) ?? {
      contact: { found: false, text: "", heading: null },
      summary: { found: false, text: "", heading: null },
      experience: { found: false, text: "", heading: null },
      education: { found: false, text: "", heading: null },
      projects: { found: false, text: "", heading: null },
      skills: { found: false, text: "", heading: null },
    },
    issues: row.cvType === "REGULAR" ? [] : (parseIssues(row.issues) ?? []),
    overallScore: row.cvType === "REGULAR" ? null : row.overallScore,
    overallDetails: row.cvType === "REGULAR" ? null : parseOverallDetails(row.overallDetails),
    cvType: row.cvType,
    autoType: row.autoType,
    detectedType: hasExtractableText(row.extractedText) && !limitedLanguageSupport(row.extractedText)
      ? resolveCvType(row.extractedText) : null,
    analysisVersion: row.analysisVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listCvs(userId: string) {
  const rows = await prisma.cvFile.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return rows.filter((row) => readOwnedCv(userId, row)).map(cvToDTO);
}

export async function listCvSummaries(userId: string): Promise<CvSummary[]> {
  const rows = await prisma.cvFile.findMany({
    where: { userId },
    select: {
      id: true,
      userId: true,
      name: true,
      originalFilename: true,
      overallScore: true,
      cvType: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.filter((row) => readOwnedCv(userId, row)).map((row) => ({
    id: row.id,
    name: row.name,
    originalFilename: row.originalFilename,
    overallScore: row.cvType === "REGULAR" ? null : row.overallScore,
    cvType: row.cvType,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getCv(userId: string, id: string) {
  const row = await prisma.cvFile.findFirst({ where: { id, userId } });
  const owned = readOwnedCv(userId, row);
  return owned ? cvToDTO(owned) : null;
}

async function insertAnalysis(
  userId: string,
  input: {
    name: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    analysis: CvAnalysis;
    cvType?: CvType;
  },
) {
  const name = validName(input.name);
  if (!name) {
    return { ok: false as const, error: "Give the CV a name up to 80 characters." };
  }
  const cvType = input.cvType ?? resolveCvType(input.analysis.text);
  const stored = applyCvType(input.analysis, cvType);
  const row = await prisma.cvFile.create({
    data: {
      userId,
      name,
      originalFilename: input.originalFilename.slice(0, 200),
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      extractedText: stored.text,
      analysisVersion: ANALYSIS_VERSION,
      autoType: !input.cvType && hasExtractableText(stored.text) && !limitedLanguageSupport(stored.text),
      layoutSignals: {
        multiColumn: input.analysis.signals.multiColumn ?? null,
        hasTable: input.analysis.signals.hasTable ?? null,
      },
      sections: stored.sections,
      issues: stored.issues,
      overallScore: stored.overallScore,
      overallDetails: stored.overallDetails ?? Prisma.DbNull,
      cvType,
    },
  });
  return { ok: true as const, cv: cvToDTO(row) };
}

export async function createCvFromText(
  userId: string,
  input: {
    name: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    text: string;
  },
) {
  return insertAnalysis(userId, {
    ...input,
    analysis: analyzeCvText(input.text),
  });
}

export async function createCvFromUpload(
  userId: string,
  file: { filename: string; bytes: Uint8Array; name?: string; cvType?: CvType | null },
) {
  const extracted = await extractCv(file.filename, file.bytes);
  if (!extracted.ok) return extracted;
  const analysis = analyzeCvText(extracted.document.text, {
    multiColumn: extracted.document.multiColumn,
    hasTable: extracted.document.hasTable,
  });
  return insertAnalysis(userId, {
    name: file.name?.trim() || nameFromFilename(file.filename),
    originalFilename: file.filename.split(/[/\\]/).pop() || "cv",
    mimeType: extracted.document.mimeType,
    sizeBytes: file.bytes.byteLength,
    analysis,
    cvType: file.cvType ?? undefined,
  });
}

async function rescoreCv(tx: Prisma.TransactionClient, userId: string, cv: CvRow) {
  const sections = parseSections(cv.sections);
  const experienceText = sections?.experience.text ?? "";
  const regular = cv.cvType === "REGULAR";
  const checks = await tx.cvJobMatch.findMany({
    where: { userId, cvFileId: cv.id },
  });
  for (const check of checks) {
    const scored = scoreCvAgainstJob({
      text: cv.extractedText,
      experienceText,
      overallScore: regular ? 0 : (cv.overallScore ?? 0),
      jobDescription: check.jobDescription,
      targetRole: check.jobTitle ?? "",
      regular,
    });
    await tx.cvJobMatch.updateMany({
      where: { id: check.id, userId },
      data: {
        score: scored.details.score,
        details: { match: scored.details, fixes: scored.fixes } as Prisma.InputJsonValue,
      },
    });
  }

  const applications = await tx.application.findMany({
    where: { userId, cvFileId: cv.id, matchCheckedAt: { not: null } },
  });
  for (const application of applications) {
    const jobDescription = application.jobDescription?.trim() ?? "";
    if (!jobDescription) continue;
    const scored = scoreCvAgainstJob({
      text: cv.extractedText,
      experienceText,
      overallScore: regular ? 0 : (cv.overallScore ?? 0),
      jobDescription,
      targetRole: application.role,
      regular,
    });
    await tx.application.updateMany({
      where: { id: application.id, userId, cvFileId: cv.id, jobDescription: application.jobDescription, role: application.role },
      data: {
        matchScore: scored.details.score,
        matchDetails: scored.details as Prisma.InputJsonValue,
        matchCheckedAt: new Date(),
      },
    });
  }
}

function savedSignals(row: CvRow) {
  const values = row.layoutSignals;
  const layout = values && typeof values === "object" && !Array.isArray(values) ? values : {};
  // Older uploads only stored warnings. Recover positive signals where possible.
  const legacy = parseIssues(row.issues) ?? [];
  return {
    multiColumn: typeof layout.multiColumn === "boolean" ? layout.multiColumn :
      legacy.some((issue) => issue.code === "multi_column") || undefined,
    hasTable: typeof layout.hasTable === "boolean" ? layout.hasTable :
      legacy.some((issue) => issue.code === "tables_or_odd_characters") || undefined,
  };
}

// All score writers lock the parent before reading the rubric or changing dependent rows.
export async function lockOwnedCv(tx: Prisma.TransactionClient, userId: string, id: string) {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "CvFile" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
  return rows.length ? tx.cvFile.findFirst({ where: { id, userId } }) : null;
}

export async function setCvType(userId: string, id: string, choice: CvType | "AUTO") {
  return prisma.$transaction(async (tx) => {
    const existing = await lockOwnedCv(tx, userId, id);
    if (!existing) return { ok: false as const, reason: "not_found" as const };
    const autoType = choice === "AUTO";
    const cvType = resolveCvType(existing.extractedText, choice);
    if (existing.cvType === cvType && existing.autoType === autoType && existing.analysisVersion === ANALYSIS_VERSION) {
      return { ok: true as const, cv: cvToDTO(existing) };
    }
    const signals = savedSignals(existing);
    const stored = applyCvType(analyzeCvText(existing.extractedText, signals), cvType);
    const row = await tx.cvFile.update({
      where: { id, userId },
      data: {
        cvType,
        autoType,
        analysisVersion: ANALYSIS_VERSION,
        layoutSignals: { multiColumn: signals.multiColumn ?? null, hasTable: signals.hasTable ?? null },
        sections: stored.sections,
        issues: stored.issues,
        overallScore: stored.overallScore,
        overallDetails: stored.overallDetails ?? Prisma.DbNull,
      },
    });
    await rescoreCv(tx, userId, row);
    return { ok: true as const, cv: cvToDTO(row) };
  }, { timeout: 20_000 });
}

export async function renameCv(userId: string, id: string, name: string) {
  const trimmed = validName(name);
  if (!trimmed) {
    return { ok: false as const, reason: "invalid" as const, error: "Give the CV a name up to 80 characters." };
  }
  const existing = await prisma.cvFile.findFirst({ where: { id, userId } });
  if (!readOwnedCv(userId, existing)) {
    return { ok: false as const, reason: "not_found" as const };
  }
  const result = await prisma.cvFile.updateMany({
    where: { id, userId },
    data: { name: trimmed },
  });
  if (result.count !== 1) return { ok: false as const, reason: "not_found" as const };
  const row = await getCv(userId, id);
  if (!row) return { ok: false as const, reason: "not_found" as const };
  return { ok: true as const, cv: row };
}

export async function deleteCv(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    if (!await lockOwnedCv(tx, userId, id)) return false;
    await tx.application.updateMany({
      where: { userId, cvFileId: id },
      data: { matchScore: null, matchDetails: Prisma.DbNull, matchCheckedAt: null },
    });
    const result = await tx.cvFile.deleteMany({ where: { id, userId } });
    return result.count === 1;
  });
}

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { authorizeResumeExport, readOwnedResume } from "@/lib/resume/access";
import {
  coerceResumeContent,
  emptyResumeContent,
  parseResumeContent,
  type ResumeContent,
} from "@/lib/resume/content";

export type ResumeDTO = {
  id: string;
  name: string;
  content: ResumeContent;
  createdAt: string;
  updatedAt: string;
};

export type ResumeSummary = {
  id: string;
  name: string;
};

type ResumeRow = {
  id: string;
  userId: string;
  name: string;
  content: Prisma.JsonValue;
  createdAt: Date;
  updatedAt: Date;
};

function toDTO(row: ResumeRow): ResumeDTO {
  return {
    id: row.id,
    name: row.name,
    content: coerceResumeContent(row.content),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function validName(name: string) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80) return null;
  return trimmed;
}

export async function listResumes(userId: string) {
  const rows = await prisma.resume.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });
  return rows.filter((row) => readOwnedResume(userId, row)).map(toDTO);
}

export async function listResumeSummaries(userId: string): Promise<ResumeSummary[]> {
  const rows = await prisma.resume.findMany({
    where: { userId },
    select: { id: true, name: true, userId: true },
    orderBy: { updatedAt: "desc" },
  });
  return rows
    .filter((row) => readOwnedResume(userId, row))
    .map((row) => ({ id: row.id, name: row.name }));
}

export async function getResume(userId: string, id: string) {
  const row = await prisma.resume.findFirst({ where: { id, userId } });
  const owned = readOwnedResume(userId, row);
  return owned ? toDTO(owned) : null;
}

/** The PDF route exports only through this check. */
export async function getResumeForExport(userId: string, id: string) {
  const row = await prisma.resume.findFirst({ where: { id, userId } });
  const owned = authorizeResumeExport(userId, row);
  return owned ? toDTO(owned) : null;
}

export async function createResume(userId: string, name: string, content?: ResumeContent) {
  const trimmed = validName(name);
  if (!trimmed) {
    return { ok: false as const, error: "Give the resume a name up to 80 characters." };
  }
  const row = await prisma.resume.create({
    data: {
      userId,
      name: trimmed,
      content: content ?? emptyResumeContent(),
    },
  });
  return { ok: true as const, resume: toDTO(row) };
}

export async function updateResume(
  userId: string,
  id: string,
  input: { name?: string; content?: unknown },
) {
  const existing = await prisma.resume.findFirst({ where: { id, userId } });
  if (!readOwnedResume(userId, existing) || !existing) {
    return { ok: false as const, reason: "not_found" as const };
  }

  const data: Prisma.ResumeUpdateManyMutationInput = {};
  if (input.name !== undefined) {
    const trimmed = validName(input.name);
    if (!trimmed) {
      return {
        ok: false as const,
        reason: "invalid" as const,
        error: "Give the resume a name up to 80 characters.",
      };
    }
    data.name = trimmed;
  }
  if (input.content !== undefined) {
    const content = parseResumeContent(input.content);
    if (!content) {
      return {
        ok: false as const,
        reason: "invalid" as const,
        error: "That resume could not be saved. Check the sections and try again.",
      };
    }
    data.content = content;
  }

  if (Object.keys(data).length === 0) {
    return { ok: true as const, resume: toDTO(existing) };
  }

  const result = await prisma.resume.updateMany({ where: { id, userId }, data });
  if (result.count !== 1) return { ok: false as const, reason: "not_found" as const };
  const row = await prisma.resume.findFirst({ where: { id, userId } });
  if (!row || !readOwnedResume(userId, row)) return { ok: false as const, reason: "not_found" as const };
  return { ok: true as const, resume: toDTO(row) };
}

export async function duplicateResume(userId: string, id: string) {
  const existing = await getResume(userId, id);
  if (!existing) return null;
  const name = validName(`Copy of ${existing.name}`) ?? validName(existing.name.slice(0, 80));
  if (!name) return null;
  const created = await createResume(userId, name, existing.content);
  return created.ok ? created.resume : null;
}

export async function deleteResume(userId: string, id: string) {
  const result = await prisma.resume.deleteMany({ where: { id, userId } });
  return result.count === 1;
}

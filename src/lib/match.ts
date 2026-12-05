import "server-only";

import { toApplicationDTO } from "@/lib/applications";
import { keywordsForJob } from "@/lib/ai/extract-keywords";
import { readOwnedCv } from "@/lib/cv/access";
import { scoreJobMatch } from "@/lib/cv/job-match";
import { parseSections } from "@/lib/cv/sections";
import { prisma } from "@/lib/prisma";

export async function checkApplicationMatch(userId: string, applicationId: string) {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId },
  });
  if (!application) {
    return { ok: false as const, status: 404, error: "Application not found." };
  }

  const jobDescription = application.jobDescription?.trim() ?? "";
  if (!jobDescription) {
    return { ok: false as const, status: 400, error: "Add a job description before checking match." };
  }
  if (!application.cvFileId) {
    return { ok: false as const, status: 400, error: "Choose a CV before checking match." };
  }

  const cv = await prisma.cvFile.findFirst({
    where: { id: application.cvFileId, userId },
  });
  if (!readOwnedCv(userId, cv) || !cv) {
    return { ok: false as const, status: 400, error: "Choose a CV before checking match." };
  }

  const sections = parseSections(cv.sections);
  const extracted = await keywordsForJob(userId, jobDescription);
  const details = scoreJobMatch({
    text: cv.extractedText,
    experienceText: sections?.experience.text ?? "",
    keywords: extracted.keywords,
    targetRole: application.role,
    overallScore: cv.overallScore ?? 0,
    keywordSource: extracted.source,
    jobDescription,
  });

  await prisma.application.updateMany({
    where: { id: applicationId, userId },
    data: {
      matchScore: details.score,
      matchDetails: details,
      matchCheckedAt: new Date(),
    },
  });

  const updated = await prisma.application.findFirst({
    where: { id: applicationId, userId },
  });
  if (!updated) {
    return { ok: false as const, status: 404, error: "Application not found." };
  }

  return {
    ok: true as const,
    application: toApplicationDTO(updated),
    note: extracted.note,
  };
}

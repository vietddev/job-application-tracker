import "server-only";

import { toApplicationDTO } from "@/lib/applications";
import { readOwnedCv } from "@/lib/cv/access";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";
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
  const regular = cv.cvType === "REGULAR";
  const scored = scoreCvAgainstJob({
    text: cv.extractedText,
    experienceText: sections?.experience.text ?? "",
    overallScore: regular ? 0 : (cv.overallScore ?? 0),
    jobDescription,
    targetRole: application.role,
    regular,
  });
  const details = scored.details;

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
  };
}

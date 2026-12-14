import "server-only";

import { toApplicationDTO } from "@/lib/applications";
import { lockOwnedCv } from "@/lib/cv/files";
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

  const cvFileId = application.cvFileId;
  return prisma.$transaction(async (tx) => {
    const cv = await lockOwnedCv(tx, userId, cvFileId);
    if (!cv) {
      return { ok: false as const, status: 400, error: "Choose a CV before checking match." };
    }
    const { details } = scoreCvAgainstJob({
      text: cv.extractedText,
      experienceText: parseSections(cv.sections)?.experience.text ?? "",
      overallScore: cv.overallScore ?? 0,
      jobDescription,
      targetRole: application.role,
      regular: cv.cvType === "REGULAR",
    });
    // Preserve independent edits such as a board move. Reject only changes to scoring inputs.
    const updated = await tx.application.updateMany({
      where: { id: applicationId, userId, cvFileId, jobDescription: application.jobDescription, role: application.role },
      data: { matchScore: details.score, matchDetails: details, matchCheckedAt: new Date() },
    });
    if (updated.count !== 1) {
      return { ok: false as const, status: 409, error: "Application changed. Check the match again." };
    }
    const row = await tx.application.findFirstOrThrow({ where: { id: applicationId, userId } });
    return { ok: true as const, application: toApplicationDTO(row) };
  });
}

import "server-only";

import { toApplicationDTO } from "@/lib/applications";
import { keywordsForJob } from "@/lib/ai/extract-keywords";
import { scoreResume } from "@/lib/ats/score";
import { prisma } from "@/lib/prisma";
import { readOwnedResume } from "@/lib/resume/access";
import { parseResumeContent } from "@/lib/resume/content";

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
  if (!application.resumeId) {
    return { ok: false as const, status: 400, error: "Choose a resume before checking match." };
  }

  const resume = await prisma.resume.findFirst({
    where: { id: application.resumeId, userId },
  });
  if (!readOwnedResume(userId, resume) || !resume) {
    return { ok: false as const, status: 400, error: "Choose a resume before checking match." };
  }

  const content = parseResumeContent(resume.content);
  if (!content) {
    return { ok: false as const, status: 400, error: "That resume could not be read." };
  }

  const extracted = await keywordsForJob(userId, jobDescription);
  const details = scoreResume({
    resume: content,
    keywords: extracted.keywords,
    targetRole: application.role,
    keywordSource: extracted.source,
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

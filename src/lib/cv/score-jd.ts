import { extractKeywordsHeuristic } from "@/lib/ats/keywords";
import { scoreJobMatch, type MatchDetails } from "@/lib/cv/job-match";
import type { CvSections } from "@/lib/cv/sections";
import { zodMessage } from "@/lib/validators";
import { z } from "zod";

export const jdScoreSchema = z.object({
  jobDescription: z
    .string()
    .trim()
    .min(1, "Paste a job description to score this CV.")
    .max(20_000, "Job description is too long."),
  role: z.string().trim().max(200, "That job title is too long.").optional().default(""),
  company: z.string().trim().max(200, "That company name is too long.").optional().default(""),
});

export type JdFix = {
  id: string;
  title: string;
  detail: string;
};

export type JdScoreCv = {
  extractedText: string;
  sections: CvSections;
  overallScore: number | null;
};

export function topKeywordFixes(details: MatchDetails): JdFix[] {
  const ranked = details.highlightedMissing.length > 0 ? details.highlightedMissing : details.missingKeywords.slice(0, 3);
  return ranked.map((keyword) => ({
    id: keyword.toLowerCase(),
    title: `Missing ${keyword}`,
    detail: `This job description repeats "${keyword}", and Harbor did not find it in the CV.`,
  }));
}

/** Same deterministic match as an application. Nothing here is stored. */
export function scoreCvAgainstJob(input: {
  text: string;
  experienceText: string;
  overallScore: number;
  jobDescription: string;
  targetRole?: string;
}) {
  const keywords = extractKeywordsHeuristic(input.jobDescription);
  const details = scoreJobMatch({
    text: input.text,
    experienceText: input.experienceText,
    keywords,
    targetRole: input.targetRole?.trim() ?? "",
    overallScore: input.overallScore,
    keywordSource: "heuristic",
    jobDescription: input.jobDescription,
  });
  return { details, fixes: topKeywordFixes(details) };
}

export function jdScoreFromCv(cv: JdScoreCv | null, body: unknown) {
  if (!cv) return { ok: false as const, status: 404, error: "CV not found." };
  const parsed = jdScoreSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false as const, status: 400, error: zodMessage(parsed.error) };
  }
  const scored = scoreCvAgainstJob({
    text: cv.extractedText,
    experienceText: cv.sections.experience.text,
    overallScore: cv.overallScore ?? 0,
    jobDescription: parsed.data.jobDescription,
    targetRole: parsed.data.role,
  });
  return {
    ok: true as const,
    details: scored.details,
    fixes: scored.fixes,
    role: parsed.data.role,
    company: parsed.data.company,
  };
}

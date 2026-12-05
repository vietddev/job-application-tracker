import { extractKeywordsHeuristic, isJobSkill } from "@/lib/ats/keywords";
import type { CvType } from "@/lib/cv/cv-type";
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
  cvType?: CvType;
};

export function topKeywordFixes(details: MatchDetails): JdFix[] {
  const pool = [...details.highlightedMissing, ...details.missingKeywords];
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const keyword of pool) {
    const key = keyword.toLowerCase();
    if (seen.has(key) || !isJobSkill(keyword)) continue;
    seen.add(key);
    skills.push(keyword);
    if (skills.length === 3) break;
  }
  return skills.map((keyword) => ({
    id: keyword.toLowerCase(),
    title: `Missing ${keyword}`,
    detail: `This job asks for ${keyword}, and Harbor did not find it in the CV.`,
  }));
}

/** Same deterministic match as an application. The route stores the result. */
export function scoreCvAgainstJob(input: {
  text: string;
  experienceText: string;
  overallScore: number;
  jobDescription: string;
  targetRole?: string;
  regular?: boolean;
}) {
  const keywords = extractKeywordsHeuristic(input.jobDescription);
  const details = scoreJobMatch({
    text: input.text,
    experienceText: input.experienceText,
    keywords,
    targetRole: input.targetRole?.trim() ?? "",
    overallScore: input.regular ? 0 : input.overallScore,
    keywordSource: "heuristic",
    jobDescription: input.jobDescription,
    omitQuality: input.regular,
  });
  return { details, fixes: topKeywordFixes(details) };
}

export function jdScoreFromCv(cv: JdScoreCv | null, body: unknown) {
  if (!cv) return { ok: false as const, status: 404, error: "CV not found." };
  const parsed = jdScoreSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false as const, status: 400, error: zodMessage(parsed.error) };
  }
  const regular = cv.cvType === "REGULAR";
  const scored = scoreCvAgainstJob({
    text: cv.extractedText,
    experienceText: cv.sections.experience.text,
    overallScore: regular ? 0 : (cv.overallScore ?? 0),
    jobDescription: parsed.data.jobDescription,
    targetRole: parsed.data.role,
    regular,
  });
  return {
    ok: true as const,
    details: scored.details,
    fixes: scored.fixes,
    role: parsed.data.role,
    company: parsed.data.company,
    jobDescription: parsed.data.jobDescription,
  };
}

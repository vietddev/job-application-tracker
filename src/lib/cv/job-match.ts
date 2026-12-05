import { z } from "zod";
import { keywordCoverage, keywordImportance, matchKeywordList } from "@/lib/ats/keywords";
import { fieldAlignment } from "@/lib/cv/profile";
import { FLUFF, STOPWORDS, indexText, tokenize } from "@/lib/ats/text";

export const MATCH_WEIGHTS = {
  keywords: 50,
  experience: 30,
  quality: 20,
} as const;

export const FIT_LABEL = "estimated fit" as const;

export const matchBreakdownSchema = z.object({
  keywords: z.number(),
  experience: z.number(),
  quality: z.number(),
});

export const matchDetailsSchema = z.object({
  score: z.number().int().min(0).max(100),
  label: z.literal(FIT_LABEL),
  version: z.literal(2),
  breakdown: matchBreakdownSchema,
  weights: z.object({
    keywords: z.literal(50),
    experience: z.literal(30),
    quality: z.literal(20),
  }),
  matchedKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  highlightedMissing: z.array(z.string()),
  // "ai" stays so match details saved before keyword extraction was deterministic still parse.
  keywordSource: z.enum(["ai", "heuristic"]),
});

export type MatchBreakdown = z.infer<typeof matchBreakdownSchema>;
export type MatchDetails = z.infer<typeof matchDetailsSchema>;

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function experienceRelevance(
  experienceText: string,
  keywords: string[],
  targetRole: string,
  jobDescription = "",
) {
  const experience = indexText(experienceText);
  if (experience.tokens.length === 0) return 0;
  const coverage = keywordCoverage(keywords, experience);
  const roleTokens = tokenize(targetRole).filter(
    (token) => token.length >= 3 && !STOPWORDS.has(token) && !FLUFF.has(token),
  );
  const titleScore =
    roleTokens.length === 0
      ? coverage
      : roleTokens.filter((token) => keywordCoverage([token], experience) > 0).length / roleTokens.length;
  const alignment = fieldAlignment(experienceText, `${targetRole}\n${jobDescription}`);
  if (keywords.length === 0) {
    return clamp(((alignment ?? titleScore) * 0.7 + titleScore * 0.3) * 100);
  }
  if (alignment == null) return clamp((0.7 * coverage + 0.3 * titleScore) * 100);
  return clamp((0.45 * coverage + 0.2 * titleScore + 0.35 * alignment) * 100);
}

export function termCount(haystack: string, term: string) {
  const source = haystack.toLowerCase();
  const needle = term.toLowerCase().trim();
  if (!needle) return 0;
  let count = 0;
  let index = 0;
  while (index < source.length) {
    const at = source.indexOf(needle, index);
    if (at < 0) break;
    count += 1;
    index = at + Math.max(needle.length, 1);
  }
  return count;
}

/**
 * Up to three missing skills, ranked by whether they are real terms, how often
 * the posting repeats them, and whether they sit in the requirements.
 */
export function highlightMissing(missing: string[], jobDescription: string) {
  const ranked = [...missing].sort(
    (left, right) => keywordImportance(right, jobDescription) - keywordImportance(left, jobDescription),
  );
  return ranked.slice(0, Math.min(3, ranked.length));
}

export function scoreJobMatch(input: {
  text: string;
  experienceText: string;
  keywords: string[];
  targetRole: string;
  overallScore: number;
  keywordSource: "ai" | "heuristic";
  jobDescription: string;
  /** Regular CVs have no ATS quality score. Keyword and experience weights are scaled to 100. */
  omitQuality?: boolean;
}): MatchDetails {
  const { matched, missing } = matchKeywordList(input.keywords, input.text);
  const breakdown: MatchBreakdown = {
    keywords: input.keywords.length === 0 ? 0 : clamp((matched.length / input.keywords.length) * 100),
    experience: experienceRelevance(input.experienceText, input.keywords, input.targetRole, input.jobDescription),
    quality: input.omitQuality ? 0 : clamp(input.overallScore),
  };
  const weighted = input.omitQuality
    ? (breakdown.keywords * MATCH_WEIGHTS.keywords + breakdown.experience * MATCH_WEIGHTS.experience) /
      (MATCH_WEIGHTS.keywords + MATCH_WEIGHTS.experience)
    : (breakdown.keywords * MATCH_WEIGHTS.keywords +
        breakdown.experience * MATCH_WEIGHTS.experience +
        breakdown.quality * MATCH_WEIGHTS.quality) /
      100;
  return {
    score: clamp(weighted),
    label: FIT_LABEL,
    version: 2,
    breakdown,
    weights: MATCH_WEIGHTS,
    matchedKeywords: matched,
    missingKeywords: missing,
    highlightedMissing: highlightMissing(missing, input.jobDescription),
    keywordSource: input.keywordSource,
  };
}

export function parseMatchDetails(value: unknown): MatchDetails | null {
  const parsed = matchDetailsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

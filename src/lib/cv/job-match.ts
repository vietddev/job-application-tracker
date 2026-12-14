import { z } from "zod";
import { extractRequirements, keywordImportance } from "@/lib/ats/keywords";
import { evidenceClauses, evidenceFor, titleCoverage } from "@/lib/ats/evidence";
import { limitedLanguageSupport } from "@/lib/cv/issues";
import { fieldAlignment } from "@/lib/cv/profile";
import { sameConcept } from "@/lib/ats/text";

export const REGULAR_WEIGHTS = { keywords: 100, experience: 0, quality: 0 } as const;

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
  score: z.number().int().min(0).max(100).nullable(),
  label: z.literal(FIT_LABEL),
  version: z.union([z.literal(2), z.literal(3)]),
  reason: z.string().optional(),
  review: z.array(z.string()).optional(),
  evidence: z.array(z.object({
    term: z.string(),
    priority: z.enum(["required", "standard", "optional"]),
    line: z.number().int().nullable(),
    section: z.string().nullable(),
    note: z.string().nullable(),
    credit: z.number().min(0).max(1),
  })).optional(),
  breakdown: matchBreakdownSchema,
  weights: z.union([
    z.object({ keywords: z.literal(50), experience: z.literal(30), quality: z.literal(20) }),
    z.object({ keywords: z.literal(100), experience: z.literal(0), quality: z.literal(0) }),
  ]),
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
  keywords?: string[];
  targetRole: string;
  overallScore: number;
  keywordSource: "ai" | "heuristic";
  jobDescription: string;
  /** Regular CVs use only evidence-backed keyword coverage. */
  omitQuality?: boolean;
}): MatchDetails {
  const { requirements, review } = extractRequirements(input.jobDescription);
  const clauses = evidenceClauses(input.text);
  const reason = !requirements.length
    ? "No usable job requirements found. Include the skills or qualifications the role needs."
    : !/[\p{L}]/u.test(input.text) ? "No readable CV text. Try a text PDF or DOCX."
    : limitedLanguageSupport(input.text) ? "Harbor read this CV but cannot reliably match this language." : undefined;
  const matched: string[] = [];
  const missing: string[] = [];
  let total = 0;
  let coverage = 0;
  let work = 0;
  const labels = input.keywords ?? [];
  const order = new Map(labels.map((label, index) => [label.toLowerCase(), index]));
  const ordered = requirements.slice().sort((a, b) =>
    (order.get(a.term.toLowerCase()) ?? Infinity) - (order.get(b.term.toLowerCase()) ?? Infinity),
  );
  const evidence = ordered.map((req) => {
    const term = input.keywords?.find((key) => sameConcept(req.term, key)) ?? req.term;
    const hit = reason ? null : evidenceFor(req, clauses);
    const weight = req.priority === "required" ? 3 : req.priority === "optional" ? 1 : 2;
    total += weight;
    coverage += weight * (hit?.credit ?? 0);
    work += weight * (hit?.work ?? 0);
    if (!reason) (hit ? matched : missing).push(term);
    return {
      term, priority: req.priority, line: hit?.line ?? null, section: hit?.section ?? null,
      note: hit?.note ?? null, credit: hit?.credit ?? 0,
    };
  });
  const title = titleCoverage(input.targetRole, clauses);
  const workRatio = total ? work / total : 0;
  const applied = clauses.filter((row) => row.key === "experience" || row.key === "projects");
  const alignment = !input.omitQuality && work > 0 ? fieldAlignment(
    applied.map((row) => row.clause).join("\n"),
    [input.targetRole, ...requirements.map(({ term }) => term)].join("\n"),
  ) : null;
  const relevance = title == null ? workRatio : 0.8 * workRatio + 0.2 * title;
  const weights = input.omitQuality ? REGULAR_WEIGHTS : MATCH_WEIGHTS;
  const breakdown: MatchBreakdown = {
    keywords: total ? clamp(100 * coverage / total) : 0,
    experience: input.omitQuality ? 0 : clamp(100 * (alignment == null ? relevance : 0.65 * relevance + 0.35 * alignment)),
    quality: input.omitQuality ? 0 : clamp(input.overallScore),
  };
  const weighted = (breakdown.keywords * weights.keywords + breakdown.experience * weights.experience +
    breakdown.quality * weights.quality) / 100;
  const highlightedMissing = (["required", "standard", "optional"] as const)
    .flatMap((priority) => highlightMissing(evidence.filter((entry) =>
      entry.priority === priority && missing.includes(entry.term),
    ).map((entry) => entry.term), input.jobDescription)).slice(0, 3);
  return {
    score: reason ? null : clamp(weighted),
    ...(reason && { reason }),
    evidence: reason ? [] : evidence,
    review,
    label: FIT_LABEL,
    version: 3,
    breakdown,
    weights,
    matchedKeywords: matched,
    missingKeywords: missing,
    highlightedMissing,
    keywordSource: input.keywordSource,
  };
}

export function parseMatchDetails(value: unknown): MatchDetails | null {
  const parsed = matchDetailsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

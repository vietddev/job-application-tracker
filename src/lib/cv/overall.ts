import { z } from "zod";
import { bulletQuality, isVagueBullet, scoreBullet, startsWithActionVerb } from "@/lib/ats/score";
import type { CvIssue } from "@/lib/cv/issues";
import {
  SECTION_KEYS,
  SECTION_LABELS,
  extractBullets,
  wordCount,
  type CvBullet,
  type CvSectionKey,
  type CvSections,
} from "@/lib/cv/sections";

export const OVERALL_WEIGHTS = {
  readability: 30,
  bullets: 30,
  completeness: 20,
  length: 20,
} as const;

export const OVERALL_LABEL = "estimated CV check" as const;

const FIX_KINDS = ["ats", "section", "bullet", "vague", "metric", "length"] as const;

export const overallFixSchema = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string(),
  line: z.number().int().nullable(),
  bulletText: z.string().nullable(),
  priority: z.number(),
  kind: z.enum(FIX_KINDS),
  canImprove: z.boolean(),
});

export const overallBreakdownSchema = z.object({
  readability: z.number(),
  bullets: z.number(),
  completeness: z.number(),
  length: z.number(),
});

export const overallDetailsSchema = z.object({
  score: z.number().int().min(0).max(100),
  label: z.literal(OVERALL_LABEL),
  breakdown: overallBreakdownSchema,
  weights: z.object({
    readability: z.literal(30),
    bullets: z.literal(30),
    completeness: z.literal(20),
    length: z.literal(20),
  }),
  fixes: z.array(overallFixSchema),
  wordCount: z.number().int(),
  pageEstimate: z.number().int(),
});

export type OverallFix = z.infer<typeof overallFixSchema>;
export type OverallBreakdown = z.infer<typeof overallBreakdownSchema>;
export type OverallDetails = z.infer<typeof overallDetailsSchema>;

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function pageEstimate(words: number) {
  if (words <= 0) return 0;
  return Math.max(1, Math.round(words / 450));
}

export function readabilityScore(issues: CvIssue[], sections: CvSections) {
  if (issues.some((issue) => issue.code === "no_text")) return 0;
  let score = 100;
  if (issues.some((issue) => issue.code === "multi_column")) score -= 40;
  if (issues.some((issue) => issue.code === "tables_or_odd_characters")) score -= 25;
  const missingHeadings = issues.find((issue) => issue.code === "missing_headings");
  if (missingHeadings) {
    const missing = (["summary", "experience", "education", "skills"] as const).filter(
      (key) => !sections[key].found,
    ).length;
    score -= missing * 10;
  }
  if (!sections.contact.found) score -= 10;
  return clamp(score);
}

export function sectionCompleteness(sections: CvSections) {
  const found = SECTION_KEYS.filter((key) => sections[key].found).length;
  return clamp((found / SECTION_KEYS.length) * 100);
}

export function bulletSectionScore(bullets: CvBullet[], sections: CvSections) {
  if (bullets.length === 0) {
    return sections.experience.text.trim() ? 25 : 0;
  }
  return bulletQuality(bullets.map((bullet) => bullet.text));
}

export function lengthClarityScore(text: string, bullets: CvBullet[]) {
  const words = wordCount(text);
  if (words < 12) return 0;
  let length = 100;
  if (words < 150) length = 55;
  else if (words < 250) length = 75;
  else if (words <= 800) length = 100;
  else if (words <= 1100) length = 70;
  else length = 40;

  if (bullets.length === 0) return clamp(length * 0.7);
  const vague = bullets.filter((bullet) => isVagueBullet(bullet.text)).length / bullets.length;
  const withNumber = bullets.filter((bullet) => /\d/.test(bullet.text)).length / bullets.length;
  const clarity = clamp(100 - vague * 60 - (1 - withNumber) * 25);
  return clamp(length * 0.65 + clarity * 0.35);
}

export function overallScoreFrom(breakdown: OverallBreakdown) {
  const weighted =
    breakdown.readability * OVERALL_WEIGHTS.readability +
    breakdown.bullets * OVERALL_WEIGHTS.bullets +
    breakdown.completeness * OVERALL_WEIGHTS.completeness +
    breakdown.length * OVERALL_WEIGHTS.length;
  return clamp(weighted / 100);
}

function bulletFix(bullet: CvBullet): OverallFix | null {
  const text = bullet.text.trim();
  const words = text.split(/\s+/).length;
  const vague = isVagueBullet(text);
  const weak = scoreBullet(text) < 70 || !startsWithActionVerb(text) || vague;
  const missingNumber = words >= 8 && !/\d|\[X%?\]/.test(text);
  if (!weak && !missingNumber) return null;

  const reasons: string[] = [];
  if (!startsWithActionVerb(text) || vague) {
    reasons.push(vague ? "The wording is vague." : "It doesn't start with an action verb.");
  }
  if (missingNumber) reasons.push("It doesn't include a number.");
  const kind = vague ? "vague" : missingNumber && scoreBullet(text) >= 70 ? "metric" : "bullet";
  const title =
    kind === "metric"
      ? `Line ${bullet.line}: missing a number`
      : kind === "vague"
        ? `Line ${bullet.line}: vague wording`
        : `Line ${bullet.line}: weak bullet`;
  return {
    id: `${kind}:${bullet.line}`,
    title,
    detail: `${reasons.join(" ")} Tighten this line with a specific action. Use [X%] where only you know the figure.`.trim(),
    line: bullet.line,
    bulletText: text,
    priority: kind === "metric" ? 40 : vague ? 48 : 52,
    kind,
    canImprove: true,
  };
}

function sectionFix(key: CvSectionKey, sections: CvSections): OverallFix | null {
  if (sections[key].found) return null;
  const label = SECTION_LABELS[key];
  const priority: Record<CvSectionKey, number> = {
    experience: 80,
    education: 72,
    skills: 70,
    contact: 66,
    summary: 60,
    projects: 32,
  };
  return {
    id: `section:${key}`,
    title: `Missing ${label} section`,
    detail:
      key === "projects"
        ? "Harbor didn't find a Projects heading. Add one if you have project work."
        : `Harbor didn't find a ${label} section. Add a ${label} heading and the text under it.`,
    line: null,
    bulletText: null,
    priority: priority[key],
    kind: "section",
    canImprove: false,
  };
}

export function buildOverallFixes(input: {
  text: string;
  sections: CvSections;
  issues: CvIssue[];
  bullets: CvBullet[];
}): OverallFix[] {
  const fixes: OverallFix[] = [];
  if (input.issues.some((issue) => issue.code === "no_text")) {
    return [
      {
        id: "ats:no_text",
        title: "No extractable text",
        detail:
          "This file looks like a scanned image. Harbor can't check a CV it can't read. Upload a text PDF or a DOCX.",
        line: null,
        bulletText: null,
        priority: 100,
        kind: "ats",
        canImprove: false,
      },
    ];
  }

  if (input.issues.some((issue) => issue.code === "multi_column")) {
    fixes.push({
      id: "ats:multi_column",
      title: "Use a single column",
      detail: "A multi-column layout is easy for a person to scan and easy for an ATS to read in the wrong order.",
      line: null,
      bulletText: null,
      priority: 90,
      kind: "ats",
      canImprove: false,
    });
  }
  if (input.issues.some((issue) => issue.code === "tables_or_odd_characters")) {
    fixes.push({
      id: "ats:tables",
      title: "Move text out of tables",
      detail: "Tables, text boxes, and odd characters often disappear in an ATS. Put the same words in normal lines.",
      line: null,
      bulletText: null,
      priority: 85,
      kind: "ats",
      canImprove: false,
    });
  }

  for (const key of SECTION_KEYS) {
    const fix = sectionFix(key, input.sections);
    if (fix) fixes.push(fix);
  }

  const words = wordCount(input.text);
  if (words > 800) {
    fixes.push({
      id: "length:long",
      title: "This CV is long",
      detail: `Harbor counted ${words} words, about ${pageEstimate(words)} pages. Most ATS-friendly CVs stay within two pages (about 800 words).`,
      line: null,
      bulletText: null,
      priority: 55,
      kind: "length",
      canImprove: false,
    });
  } else if (words < 150) {
    fixes.push({
      id: "length:short",
      title: "This CV is very short",
      detail: `Harbor counted ${words} words. Add a bit more about what you did, including a number where you have one.`,
      line: null,
      bulletText: null,
      priority: 36,
      kind: "length",
      canImprove: false,
    });
  }

  for (const bullet of input.bullets) {
    const fix = bulletFix(bullet);
    if (fix) fixes.push(fix);
  }

  return fixes
    .sort((left, right) => right.priority - left.priority || (left.line ?? 0) - (right.line ?? 0))
    .slice(0, 12);
}

export function scoreOverall(text: string, sections: CvSections, issues: CvIssue[]): OverallDetails {
  const bullets = extractBullets(text);
  const noText = issues.some((issue) => issue.code === "no_text");
  const breakdown: OverallBreakdown = {
    readability: readabilityScore(issues, sections),
    bullets: noText ? 0 : bulletSectionScore(bullets, sections),
    completeness: noText ? 0 : sectionCompleteness(sections),
    length: noText ? 0 : lengthClarityScore(text, bullets),
  };
  return {
    score: overallScoreFrom(breakdown),
    label: OVERALL_LABEL,
    breakdown,
    weights: OVERALL_WEIGHTS,
    fixes: buildOverallFixes({ text, sections, issues, bullets }),
    wordCount: wordCount(text),
    pageEstimate: pageEstimate(wordCount(text)),
  };
}

export function parseOverallDetails(value: unknown): OverallDetails | null {
  const parsed = overallDetailsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

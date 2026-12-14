import { z } from "zod";
import { bulletQuality, hasMetric, isVagueBullet, scoreBullet, startsWithActionVerb } from "@/lib/ats/score";
import type { CvIssue } from "@/lib/cv/issues";
import { cvProfile, hasAvailability, hasCertificates, hasLanguages, type CvProfile } from "@/lib/cv/profile";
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

export function readabilityScore(issues: CvIssue[], sections: CvSections, profile: CvProfile = "tech") {
  if (issues.some((issue) => issue.code === "no_text")) return 0;
  let score = 100;
  if (issues.some((issue) => issue.code === "multi_column")) score -= 40;
  if (issues.some((issue) => issue.code === "tables_or_odd_characters")) score -= 25;
  if (profile === "service") {
    if (!sections.experience.found) score -= 10;
    if (!sections.skills.found) score -= 10;
    if (!sections.contact.found) score -= 10;
    return clamp(score);
  }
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

export function bulletSectionScore(bullets: CvBullet[], sections: CvSections, profile: CvProfile = "tech") {
  if (bullets.length === 0) {
    return sections.experience.found ? (profile === "service" ? 70 : 25) : 0;
  }
  if (profile === "service") {
    const total = bullets.reduce((sum, bullet) => sum + serviceBulletScore(bullet.text), 0);
    return clamp(total / bullets.length);
  }
  return bulletQuality(bullets.map((bullet) => bullet.text));
}

function serviceBulletScore(text: string) {
  const base = scoreBullet(text);
  if (isVagueBullet(text) || base < 50) return base;
  if (hasMetric(text)) return base;
  return clamp(base + 15);
}

export function lengthClarityScore(text: string, bullets: CvBullet[], profile: CvProfile = "tech") {
  const words = wordCount(text);
  if (words < 12) return 0;
  if (profile === "service") return serviceLengthScore(words, bullets);
  let length = 100;
  if (words < 150) length = 55;
  else if (words < 250) length = 75;
  else if (words <= 800) length = 100;
  else if (words <= 1100) length = 70;
  else length = 40;

  if (bullets.length === 0) return clamp(length * 0.7);
  const vague = bullets.filter((bullet) => isVagueBullet(bullet.text)).length / bullets.length;
  const withNumber = bullets.filter((bullet) => hasMetric(bullet.text)).length / bullets.length;
  const clarity = clamp(100 - vague * 60 - (1 - withNumber) * 25);
  return clamp(length * 0.65 + clarity * 0.35);
}

function serviceLengthScore(words: number, bullets: CvBullet[]) {
  let length = 100;
  if (words < 40) length = 60;
  else if (words <= 500) length = 100;
  else if (words <= 800) length = 80;
  else length = 50;
  if (bullets.length === 0) return clamp(length * 0.85);
  const vague = bullets.filter((bullet) => isVagueBullet(bullet.text)).length / bullets.length;
  const clarity = clamp(100 - vague * 60);
  return clamp(length * 0.7 + clarity * 0.3);
}

function serviceCompleteness(text: string, sections: CvSections) {
  const core = (["contact", "experience", "skills"] as const).filter((key) => sections[key].found).length;
  let score = (core / 3) * 70;
  if (sections.summary.found) score += 8;
  if (sections.education.found) score += 6;
  if (hasCertificates(text)) score += 8;
  if (hasLanguages(text)) score += 8;
  if (hasAvailability(text)) score += 8;
  return clamp(score);
}

export function overallScoreFrom(breakdown: OverallBreakdown) {
  const weighted =
    breakdown.readability * OVERALL_WEIGHTS.readability +
    breakdown.bullets * OVERALL_WEIGHTS.bullets +
    breakdown.completeness * OVERALL_WEIGHTS.completeness +
    breakdown.length * OVERALL_WEIGHTS.length;
  return clamp(weighted / 100);
}

function bulletFix(bullet: CvBullet, profile: CvProfile): OverallFix | null {
  const text = bullet.text.trim();
  const words = text.split(/\s+/).length;
  const vague = isVagueBullet(text);
  const weak = scoreBullet(text) < 70 || !startsWithActionVerb(text) || vague;
  const missingNumber = profile === "tech" && words >= 8 && !hasMetric(text);
  if (!weak && !missingNumber) return null;

  const reasons: string[] = [];
  if (!startsWithActionVerb(text) || vague) {
    reasons.push(vague ? "The wording is vague." : "It doesn't start with an action verb.");
  }
  if (missingNumber) reasons.push("It doesn't show the scale or result.");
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
    detail:
      profile === "service"
        ? `${reasons.join(" ")} Say what you did on the shift, in plain words.`.trim()
        : `${reasons.join(" ")} Describe what changed and include a quantity if you know it.`.trim(),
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
        : `Add your ${label.toLowerCase()} under a clear heading so Harbor can find it.`,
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
  profile?: CvProfile;
}): OverallFix[] {
  const profile = input.profile ?? cvProfile(input.text);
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
    if (profile === "service" && (key === "projects" || key === "education")) continue;
    const fix = sectionFix(key, input.sections);
    if (fix) fixes.push(fix);
  }

  if (profile === "service") {
    if (!hasCertificates(input.text)) {
      fixes.push({
        id: "service:certificate",
        title: "Add a certificate you hold",
        detail:
          "For café, kitchen, and cleaning work in Helsinki, name a hygiene passport (hygieniapassi), an alcohol passport (anniskelupassi), or a forklift or driving licence if you have one.",
        line: null,
        bulletText: null,
        priority: 58,
        kind: "section",
        canImprove: false,
      });
    }
    if (!hasLanguages(input.text)) {
      fixes.push({
        id: "service:languages",
        title: "Name the languages you work in",
        detail: "Say whether you can work in Finnish, English, or Swedish. Helsinki postings ask for this directly.",
        line: null,
        bulletText: null,
        priority: 56,
        kind: "section",
        canImprove: false,
      });
    }
    if (!hasAvailability(input.text)) {
      fixes.push({
        id: "service:availability",
        title: "Say when you can work",
        detail: "Add shifts, evenings, weekends, or a flexible schedule if that matches the jobs you want.",
        line: null,
        bulletText: null,
        priority: 54,
        kind: "section",
        canImprove: false,
      });
    }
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
  } else if (profile === "tech" && words < 150) {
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
  } else if (profile === "service" && words < 40) {
    fixes.push({
      id: "length:short",
      title: "This CV is very short",
      detail: `Harbor counted ${words} words. A short CV is fine for shift work. Add where you worked and which shifts you can do.`,
      line: null,
      bulletText: null,
      priority: 36,
      kind: "length",
      canImprove: false,
    });
  }

  for (const bullet of input.bullets) {
    const fix = bulletFix(bullet, profile);
    if (fix) fixes.push(fix);
  }

  return fixes
    .sort((left, right) => right.priority - left.priority || (left.line ?? 0) - (right.line ?? 0))
    .slice(0, 12);
}

export function scoreOverall(text: string, sections: CvSections, issues: CvIssue[], profile = cvProfile(text)): OverallDetails {
  const claims = new Set<string>();
  const bullets = extractBullets(text).filter(({ text }) => {
    const key = text.toLowerCase().replace(/\s+/g, " ").trim();
    if (claims.has(key)) return false;
    claims.add(key);
    return true;
  });
  const distinctText = [...new Set(text.split("\n").map((line) => line.trim()))].join("\n");
  const noText = issues.some((issue) => issue.code === "no_text");
  const breakdown: OverallBreakdown = {
    readability: readabilityScore(issues, sections, profile),
    bullets: noText ? 0 : bulletSectionScore(bullets, sections, profile),
    completeness: noText ? 0 : profile === "service" ? serviceCompleteness(text, sections) : sectionCompleteness(sections),
    length: noText ? 0 : lengthClarityScore(distinctText, bullets, profile),
  };
  return {
    score: overallScoreFrom(breakdown),
    label: OVERALL_LABEL,
    breakdown,
    weights: OVERALL_WEIGHTS,
    fixes: buildOverallFixes({ text, sections, issues, bullets, profile }),
    wordCount: wordCount(text),
    pageEstimate: pageEstimate(wordCount(text)),
  };
}

export function parseOverallDetails(value: unknown): OverallDetails | null {
  const parsed = overallDetailsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

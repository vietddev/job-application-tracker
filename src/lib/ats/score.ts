import { z } from "zod";
import { keywordCoverage, matchKeywordList } from "@/lib/ats/keywords";
import { FLUFF, STOPWORDS, indexText, stemVariants, tokenize } from "@/lib/ats/text";
import type { BulletTarget, ResumeContent } from "@/lib/resume/content";

export const WEIGHTS = {
  keywords: 40,
  experience: 20,
  bullets: 15,
  completeness: 15,
  formatting: 10,
} as const;

export const FIT_LABEL = "estimated fit" as const;

export const TRUTHFULNESS_NOTE =
  "Keep every rewrite truthful. Placeholders like [X%] are for numbers only you know — Harbor will not invent figures.";

const ACTION_VERBS = new Set([
  "lead",
  "build",
  "design",
  "manage",
  "launch",
  "create",
  "improve",
  "reduce",
  "increase",
  "ship",
  "own",
  "partner",
  "collaborate",
  "develop",
  "implement",
  "deliver",
  "establish",
  "streamline",
  "conduct",
  "facilitate",
  "mentor",
  "analyze",
  "analyse",
  "define",
  "drive",
  "grow",
  "scale",
  "automate",
  "migrate",
  "write",
  "present",
  "research",
  "prototype",
  "test",
  "coordinate",
  "negotiate",
  "spearhead",
  "architect",
  "optimize",
  "optimise",
  "introduce",
  "produce",
  "maintain",
  "direct",
  "execute",
  "generate",
  "identify",
  "organize",
  "organise",
  "plan",
  "resolve",
  "transform",
  "achieve",
  "accelerate",
  "adapt",
  "craft",
  "shape",
  "simplify",
  "consolidate",
  "integrate",
  "deploy",
  "measure",
  "quantify",
  "coach",
  "hire",
  "train",
  "document",
  "publish",
  "advocate",
  "prioritize",
  "prioritise",
  "scope",
  "interview",
  "synthesize",
  "synthesise",
  "map",
  "audit",
  "refactor",
  "debug",
  "monitor",
  "support",
  "enable",
  "influence",
  "align",
  "communicate",
]);

const WEAK_OPENING =
  /^(responsible for|worked on|helped with|assisted with|assisted in|duties included|tasked with|was responsible)\b/i;

const DATE_PATTERN =
  /^(present|current|now|\d{4}|\d{4}[-/]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\d{1,2}\/\d{4})$/i;

const bulletTargetSchema = z.union([
  z.object({ kind: z.literal("summary") }),
  z.object({
    kind: z.literal("experience"),
    entryId: z.string(),
    bulletId: z.string(),
  }),
  z.object({
    kind: z.literal("project"),
    entryId: z.string(),
    bulletId: z.string(),
  }),
]);

export const matchFixSchema = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string(),
  canRewrite: z.boolean(),
  keyword: z.string().optional(),
  bulletText: z.string().optional(),
  target: bulletTargetSchema.optional(),
});

export const scoreBreakdownSchema = z.object({
  keywords: z.number(),
  experience: z.number(),
  bullets: z.number(),
  completeness: z.number(),
  formatting: z.number(),
});

export const matchDetailsSchema = z.object({
  score: z.number().int().min(0).max(100),
  label: z.literal(FIT_LABEL),
  breakdown: scoreBreakdownSchema,
  weights: z.object({
    keywords: z.literal(40),
    experience: z.literal(20),
    bullets: z.literal(15),
    completeness: z.literal(15),
    formatting: z.literal(10),
  }),
  matchedKeywords: z.array(z.string()),
  missingKeywords: z.array(z.string()),
  fixes: z.array(matchFixSchema),
  keywordSource: z.enum(["ai", "heuristic"]),
});

export type ScoreBreakdown = z.infer<typeof scoreBreakdownSchema>;
export type MatchFix = z.infer<typeof matchFixSchema>;
export type MatchDetails = z.infer<typeof matchDetailsSchema>;

export type LocatedBullet = {
  text: string;
  target: Exclude<BulletTarget, { kind: "summary" }>;
};

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function estimatedFit(breakdown: ScoreBreakdown) {
  const weighted =
    breakdown.keywords * WEIGHTS.keywords +
    breakdown.experience * WEIGHTS.experience +
    breakdown.bullets * WEIGHTS.bullets +
    breakdown.completeness * WEIGHTS.completeness +
    breakdown.formatting * WEIGHTS.formatting;
  return clampScore(weighted / 100);
}

export function experiencePlainText(resume: ResumeContent) {
  return resume.experience
    .flatMap((entry) => [entry.title, entry.company, entry.location, ...entry.bullets.map((bullet) => bullet.text)])
    .join(" ");
}

export function resumePlainText(resume: ResumeContent) {
  return [
    resume.contact.fullName,
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    resume.contact.website,
    resume.summary,
    experiencePlainText(resume),
    resume.education
      .flatMap((entry) => [entry.school, entry.degree, entry.field, entry.details])
      .join(" "),
    resume.projects
      .flatMap((entry) => [entry.name, entry.description, ...entry.bullets.map((bullet) => bullet.text)])
      .join(" "),
    resume.skills.join(" "),
  ].join(" ");
}

export function locatedBullets(resume: ResumeContent): LocatedBullet[] {
  const experience = resume.experience.flatMap((entry) =>
    entry.bullets
      .filter((bullet) => bullet.text.trim())
      .map((bullet) => ({
        text: bullet.text.trim(),
        target: { kind: "experience" as const, entryId: entry.id, bulletId: bullet.id },
      })),
  );
  const projects = resume.projects.flatMap((entry) =>
    entry.bullets
      .filter((bullet) => bullet.text.trim())
      .map((bullet) => ({
        text: bullet.text.trim(),
        target: { kind: "project" as const, entryId: entry.id, bulletId: bullet.id },
      })),
  );
  return [...experience, ...projects];
}

function startsWithActionVerb(text: string) {
  const first = text.trim().split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, "").toLowerCase() ?? "";
  if (!first) return false;
  return stemVariants(first).some((variant) => ACTION_VERBS.has(variant));
}

export function scoreBullet(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let score = 30;
  if (startsWithActionVerb(trimmed)) score += 35;
  if (WEAK_OPENING.test(trimmed)) score -= 30;
  const words = trimmed.split(/\s+/).length;
  if (words >= 8 && words <= 28) score += 20;
  else if (words >= 5 && words <= 35) score += 10;
  if (/\d|\[X%?\]|\[N\]|\[#\]/.test(trimmed)) score += 15;
  return clampScore(score);
}

export function bulletQuality(bullets: string[]) {
  const usable = bullets.map((bullet) => bullet.trim()).filter(Boolean);
  if (usable.length === 0) return 0;
  const total = usable.reduce((sum, bullet) => sum + scoreBullet(bullet), 0);
  return clampScore(total / usable.length);
}

function filled(value: string) {
  return value.trim().length > 0;
}

export function sectionCompleteness(resume: ResumeContent) {
  const contact = filled(resume.contact.fullName) && (filled(resume.contact.email) || filled(resume.contact.phone));
  const summary = resume.summary.trim().length >= 40;
  const experience = resume.experience.some(
    (entry) =>
      filled(entry.title) &&
      filled(entry.company) &&
      (filled(entry.startDate) || filled(entry.endDate)) &&
      entry.bullets.some((bullet) => filled(bullet.text)),
  );
  const education = resume.education.some((entry) => filled(entry.school) && (filled(entry.degree) || filled(entry.field)));
  const projects = resume.projects.some(
    (entry) => filled(entry.name) && (filled(entry.description) || entry.bullets.some((bullet) => filled(bullet.text))),
  );
  const skills = resume.skills.filter((skill) => filled(skill)).length >= 3;
  const checks = [contact, summary, experience, education, projects, skills];
  return clampScore((checks.filter(Boolean).length / checks.length) * 100);
}

function recognizableDate(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return DATE_PATTERN.test(trimmed);
}

function plainText(value: string, max: number) {
  if (value.length > max) return false;
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value)) return false;
  if (/\p{Extended_Pictographic}/u.test(value)) return false;
  return true;
}

export function formattingScore(resume: ResumeContent) {
  const name = resume.contact.fullName.trim();
  const nameOk = name.length > 0 && !name.includes("\n") && plainText(name, 160);
  const dates = [
    ...resume.experience.flatMap((entry) => [entry.startDate, entry.endDate]),
    ...resume.education.flatMap((entry) => [entry.startDate, entry.endDate]),
  ];
  const datesOk = dates.every((date) => recognizableDate(date));
  const bullets = locatedBullets(resume).map((bullet) => bullet.text);
  const bulletsOk = bullets.every((bullet) => plainText(bullet, 400) && !bullet.includes("\n"));
  const skillsOk = resume.skills.every((skill) => plainText(skill, 40) && !skill.includes("\n"));
  const summaryOk = plainText(resume.summary, 1200);
  const checks = [nameOk, datesOk, bulletsOk, skillsOk, summaryOk];
  return clampScore((checks.filter(Boolean).length / checks.length) * 100);
}

function significantTokens(text: string) {
  return tokenize(text).filter((token) => token.length >= 3 && !STOPWORDS.has(token) && !FLUFF.has(token));
}

export function experienceRelevance(resume: ResumeContent, keywords: string[], targetRole: string) {
  const experience = indexText(experiencePlainText(resume));
  const coverage = keywordCoverage(keywords, experience);
  const roleTokens = significantTokens(targetRole);
  const titles = indexText(resume.experience.map((entry) => entry.title).join(" "));
  const titleScore =
    roleTokens.length === 0
      ? coverage
      : roleTokens.filter((token) => keywordCoverage([token], titles) > 0).length / roleTokens.length;
  if (keywords.length === 0) return clampScore(titleScore * 100);
  return clampScore((0.7 * coverage + 0.3 * titleScore) * 100);
}

function shortestBullet(bullets: LocatedBullet[]) {
  return [...bullets].sort((left, right) => left.text.length - right.text.length)[0] ?? null;
}

export function buildFixes(resume: ResumeContent, missingKeywords: string[]): MatchFix[] {
  const fixes: MatchFix[] = [];
  const bullets = locatedBullets(resume);
  const landing = shortestBullet(bullets);

  for (const keyword of missingKeywords.slice(0, 4)) {
    fixes.push({
      id: `keyword:${keyword.toLowerCase()}`,
      title: `Missing keyword: ${keyword}`,
      detail: landing
        ? `The job asks for “${keyword}”. A rewrite can try it in one bullet, and only where that is true.`
        : `The job asks for “${keyword}”. Add it to a bullet only if it describes work you did.`,
      canRewrite: Boolean(landing),
      keyword,
      bulletText: landing?.text,
      target: landing?.target,
    });
  }

  for (const bullet of bullets) {
    if (fixes.length >= 6) break;
    if (startsWithActionVerb(bullet.text) && !WEAK_OPENING.test(bullet.text)) continue;
    if (scoreBullet(bullet.text) >= 70) continue;
    fixes.push({
      id: `bullet:${bullet.target.kind}:${bullet.target.bulletId}`,
      title: "Tighten this bullet",
      detail: "Start with an action verb and keep it to one concise line. Use [X%] where a real number would help.",
      canRewrite: true,
      bulletText: bullet.text,
      target: bullet.target,
    });
  }

  if (fixes.length < 6 && resume.summary.trim().length < 40) {
    fixes.push({
      id: "section:summary",
      title: "Add a short summary",
      detail: "A two or three sentence summary gives an ATS a clean introduction. Write it yourself so it stays accurate.",
      canRewrite: false,
    });
  }
  if (fixes.length < 6 && resume.skills.filter((skill) => skill.trim()).length < 3) {
    fixes.push({
      id: "section:skills",
      title: "List your skills",
      detail: "Add the tools and practices you actually use. A plain list is easier for an ATS to read than a paragraph.",
      canRewrite: false,
    });
  }
  if (
    fixes.length < 6 &&
    !resume.experience.some((entry) => entry.title.trim() && entry.company.trim() && entry.bullets.some((bullet) => bullet.text.trim()))
  ) {
    fixes.push({
      id: "section:experience",
      title: "Add experience",
      detail: "Include at least one role with a title, a company, dates, and a bullet.",
      canRewrite: false,
    });
  }

  return fixes.slice(0, 6);
}

export function scoreResume(input: {
  resume: ResumeContent;
  keywords: string[];
  targetRole: string;
  keywordSource: "ai" | "heuristic";
}): MatchDetails {
  const { matched, missing } = matchKeywordList(input.keywords, resumePlainText(input.resume));
  const breakdown: ScoreBreakdown = {
    keywords: input.keywords.length === 0 ? 0 : clampScore((matched.length / input.keywords.length) * 100),
    experience: experienceRelevance(input.resume, input.keywords, input.targetRole),
    bullets: bulletQuality(locatedBullets(input.resume).map((bullet) => bullet.text)),
    completeness: sectionCompleteness(input.resume),
    formatting: formattingScore(input.resume),
  };
  return {
    score: estimatedFit(breakdown),
    label: FIT_LABEL,
    breakdown,
    weights: WEIGHTS,
    matchedKeywords: matched,
    missingKeywords: missing,
    fixes: buildFixes(input.resume, missing),
    keywordSource: input.keywordSource,
  };
}

export function parseMatchDetails(value: unknown): MatchDetails | null {
  const parsed = matchDetailsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function matchBadgeClass(score: number) {
  if (score >= 75) return "bg-primary/15 text-primary";
  if (score >= 50) return "bg-amber-500/15 text-amber-800 dark:text-amber-200";
  return "bg-destructive/15 text-destructive";
}

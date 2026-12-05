import { stemVariants } from "@/lib/ats/text";

export const TRUTHFULNESS_NOTE =
  "Keep every rewrite truthful. Placeholders like [X%] are for numbers only you know — Harbor will not invent figures.";

const ACTION_VERBS = new Set([
  "lead",
  "led",
  "build",
  "built",
  "write",
  "wrote",
  "run",
  "ran",
  "make",
  "made",
  "win",
  "won",
  "teach",
  "taught",
  "sell",
  "sold",
  "send",
  "sent",
  "find",
  "found",
  "hold",
  "held",
  "keep",
  "kept",
  "bring",
  "brought",
  "speak",
  "spoke",
  "drive",
  "drove",
  "grow",
  "grew",
  "choose",
  "chose",
  "give",
  "gave",
  "take",
  "took",
  "begin",
  "began",
  "see",
  "saw",
  "get",
  "got",
  "know",
  "knew",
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
  "scale",
  "automate",
  "migrate",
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

export const WEAK_OPENING =
  /^(responsible for|worked on|helped with|assisted with|assisted in|duties included|tasked with|was responsible)\b/i;

export const VAGUE_WORDING =
  /\b(various|stuff|things|etc\.?|and more|helped out|a lot of|some of the)\b/i;

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function startsWithActionVerb(text: string) {
  const first = text.trim().split(/\s+/)[0]?.replace(/[^a-zA-Z]/g, "").toLowerCase() ?? "";
  if (!first) return false;
  return stemVariants(first).some((variant) => ACTION_VERBS.has(variant));
}

export function isVagueBullet(text: string) {
  return WEAK_OPENING.test(text.trim()) || VAGUE_WORDING.test(text);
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

export function matchBadgeClass(score: number) {
  if (score >= 75) return "bg-primary/15 text-primary";
  if (score >= 50) return "bg-amber-500/15 text-amber-800 dark:text-amber-200";
  return "bg-destructive/15 text-destructive";
}

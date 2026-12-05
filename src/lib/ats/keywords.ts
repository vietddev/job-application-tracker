import { createHash } from "node:crypto";
import {
  FLUFF,
  STOPWORDS,
  indexText,
  keywordMatches,
  sameConcept,
  tokenize,
  type TextIndex,
} from "@/lib/ats/text";

/** Preferred labels. Matching is case-insensitive and synonym-aware. */
const LEXICON = [
  "design systems",
  "user research",
  "visual design",
  "product design",
  "design engineer",
  "cross-functional",
  "information architecture",
  "stakeholder management",
  "usability testing",
  "user experience",
  "user interface",
  "machine learning",
  "artificial intelligence",
  "continuous integration",
  "amazon web services",
  "search engine optimization",
  "JavaScript",
  "TypeScript",
  "Kubernetes",
  "PostgreSQL",
  "React",
  "Next.js",
  "Node.js",
  "Figma",
  "prototyping",
  "accessibility",
  "wireframing",
  "typography",
  "branding",
  "SQL",
  "CSS",
  "HTML",
  "Python",
  "GraphQL",
  "REST",
  "Tailwind",
  "Prisma",
  "Docker",
  "Git",
  "testing",
  "Playwright",
  "frontend",
  "backend",
  "full-stack",
  "performance",
  "collaboration",
  "mentoring",
  "leadership",
];

export function jdContentHash(text: string) {
  const normalized = text.trim().replace(/\s+/g, " ").toLowerCase();
  return createHash("sha256").update(normalized).digest("hex");
}

export function matchKeywordList(keywords: string[], text: string) {
  const index = indexText(text);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const keyword of keywords) {
    if (keywordMatches(keyword, index)) matched.push(keyword);
    else missing.push(keyword);
  }
  return { matched, missing };
}

export function keywordCoverage(keywords: string[], index: TextIndex) {
  if (keywords.length === 0) return 0;
  const hits = keywords.filter((keyword) => keywordMatches(keyword, index)).length;
  return hits / keywords.length;
}

export function extractKeywordsHeuristic(jobDescription: string) {
  const index = indexText(jobDescription);
  const found: string[] = [];
  const ordered = [...LEXICON].sort((left, right) => right.length - left.length);
  for (const term of ordered) {
    if (!keywordMatches(term, index)) continue;
    if (found.some((existing) => sameConcept(existing, term))) continue;
    found.push(term);
  }

  if (found.length < 8) {
    const covered = new Set(found.flatMap((term) => tokenize(term)));
    for (const token of index.tokens) {
      if (token.length < 4) continue;
      if (STOPWORDS.has(token) || FLUFF.has(token)) continue;
      if (covered.has(token)) continue;
      if (!/^[a-z][a-z0-9.+-]*$/.test(token)) continue;
      found.push(token);
      covered.add(token);
      if (found.length >= 16) break;
    }
  }

  return found.slice(0, 24);
}

export function cleanExtractedKeywords(keywords: string[]) {
  const cleaned: string[] = [];
  for (const keyword of keywords) {
    const text = keyword.replace(/\s+/g, " ").trim();
    if (text.length < 2 || text.length > 60) continue;
    if (cleaned.some((existing) => sameConcept(existing, text) || existing.toLowerCase() === text.toLowerCase())) {
      continue;
    }
    cleaned.push(text);
    if (cleaned.length >= 25) break;
  }
  return cleaned;
}

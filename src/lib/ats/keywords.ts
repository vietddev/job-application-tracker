import { createHash } from "node:crypto";
import { DICTIONARY } from "@/lib/ats/lexicon";
import {
  FLUFF,
  STOPWORDS,
  expandPhrases,
  indexText,
  keywordMatches,
  requirementsText,
  sameConcept,
  stem,
  tokenize,
  tokensShareStem,
} from "@/lib/ats/text";
import type { TextIndex } from "@/lib/ats/text";

export function jdContentHash(text: string) {
  const normalized = text.trim().replace(/\s+/g, " ").toLowerCase();
  return createHash("sha256").update(normalized).digest("hex");
}

export function matchKeywordList(keywords: string[], text: string) {
  const index = indexText(text);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const keyword of keywords) {
    if (keywordMatches(keyword, index, true)) matched.push(keyword);
    else missing.push(keyword);
  }
  return { matched, missing };
}

export function keywordCoverage(keywords: string[], index: TextIndex) {
  if (keywords.length === 0) return 0;
  const hits = keywords.filter((keyword) => keywordMatches(keyword, index, true)).length;
  return hits / keywords.length;
}

let cachedStems: Set<string> | null = null;

function dictionaryStems() {
  if (cachedStems) return cachedStems;
  const stems = new Set<string>();
  for (const label of DICTIONARY) {
    for (const phrase of expandPhrases(label)) {
      for (const token of tokenize(phrase)) {
        stems.add(token);
        stems.add(stem(token));
      }
    }
  }
  cachedStems = stems;
  return stems;
}

export function isDictionaryTerm(term: string) {
  return DICTIONARY.some((label) => sameConcept(label, term));
}

/** A skill, tool, or job term. Generic posting words are not. */
export function isJobSkill(term: string) {
  const tokens = tokenize(term).filter((token) => !STOPWORDS.has(token) && !FLUFF.has(token));
  if (tokens.length === 0) return false;
  if (isDictionaryTerm(term)) return true;
  const stems = dictionaryStems();
  return tokens.length > 1 && tokens.every((token) => stems.has(token) || stems.has(stem(token)));
}

function coveredBy(longer: string, shorter: string) {
  const shortTokens = tokenize(shorter);
  const longTokens = tokenize(longer);
  if (shortTokens.length === 0 || shortTokens.length >= longTokens.length) return false;
  return shortTokens.every((token) => longTokens.some((other) => tokensShareStem(token, other)));
}

/** How often this skill, or a word form / alias of it, appears. */
export function conceptFrequency(keyword: string, text: string) {
  const index = indexText(text);
  const phrases = expandPhrases(keyword)
    .map((phrase) => tokenize(phrase))
    .filter((parts) => parts.length > 0);
  if (phrases.length === 0 || index.tokens.length === 0) return 0;
  let count = 0;
  for (let start = 0; start < index.tokens.length; start += 1) {
    const hit = phrases.some((parts) => {
      if (start + parts.length > index.tokens.length) return false;
      return parts.every((part, offset) => tokensShareStem(part, index.tokens[start + offset]));
    });
    if (hit) count += 1;
  }
  return count;
}

/** Dictionary terms outrank raw phrases. Requirements and repetition add weight. */
export function keywordImportance(keyword: string, jobDescription: string) {
  const frequency = conceptFrequency(keyword, jobDescription);
  const dictionary = isDictionaryTerm(keyword) ? 100 : 0;
  const requirements = conceptFrequency(keyword, requirementsText(jobDescription)) > 0 ? 40 : 0;
  const phrase = tokenize(keyword).length > 1 ? 10 : 0;
  return dictionary + requirements + phrase + Math.min(frequency, 8) * 10;
}

function displayPhrase(phrase: string) {
  return tokenize(phrase)
    .map((token) => {
      const label = DICTIONARY.find(
        (entry) => tokenize(entry).length === 1 && (tokenize(entry)[0] === token || sameConcept(entry, token)),
      );
      return label ?? token;
    })
    .join(" ");
}

function skillPhrases(jobDescription: string) {
  const stems = dictionaryStems();
  const counts = new Map<string, number>();
  // Stay inside one line so "Docker" and the next bullet's "stakeholder" are not one phrase.
  for (const line of jobDescription.split(/\n/)) {
    const tokens = tokenize(line);
    for (const size of [2, 3]) {
      for (let index = 0; index <= tokens.length - size; index += 1) {
        const window = tokens.slice(index, index + size);
        if (window.some((token) => STOPWORDS.has(token) || FLUFF.has(token))) continue;
        if (!window.every((token) => stems.has(token) || stems.has(stem(token)))) continue;
        const phrase = window.join(" ");
        counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
      }
    }
  }
  const phrases: string[] = [];
  for (const [phrase, count] of counts) {
    if (count >= 2) phrases.push(displayPhrase(phrase));
  }
  return phrases;
}

const PRETTY: Record<string, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  postgresql: "PostgreSQL",
  kubernetes: "Kubernetes",
  tensorflow: "TensorFlow",
  pytorch: "PyTorch",
  graphql: "GraphQL",
  javascripts: "JavaScript",
  "next.js": "Next.js",
  "node.js": "Node.js",
  "ci/cd": "CI/CD",
  sql: "SQL",
  css: "CSS",
  html: "HTML",
  api: "API",
  aws: "AWS",
  gcp: "GCP",
  llm: "LLM",
  nlp: "NLP",
  cuda: "CUDA",
  pos: "POS",
  ui: "UI",
  ux: "UX",
  "c++": "C++",
  "c#": "C#",
  ".net": ".NET",
  github: "GitHub",
  gitlab: "GitLab",
};

function pretty(label: string) {
  return PRETTY[label.toLowerCase()] ?? label.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function extractKeywordsHeuristic(jobDescription: string) {
  const index = indexText(jobDescription);
  const found: string[] = [];
  const ordered = [...DICTIONARY].sort((left, right) => right.length - left.length);
  for (const term of ordered) {
    if (!keywordMatches(term, index)) continue;
    if (found.some((existing) => sameConcept(existing, term) || coveredBy(existing, term))) continue;
    found.push(pretty(term));
  }

  for (const phrase of skillPhrases(jobDescription)) {
    if (
      found.some(
        (existing) =>
          sameConcept(existing, phrase) ||
          coveredBy(existing, phrase) ||
          existing.toLowerCase() === phrase.toLowerCase(),
      )
    ) {
      continue;
    }
    if (!isJobSkill(phrase)) continue;
    found.push(phrase);
  }

  return found
    .sort(
      (left, right) =>
        keywordImportance(right, jobDescription) - keywordImportance(left, jobDescription) ||
        left.localeCompare(right),
    )
    .slice(0, 24);
}

export function cleanExtractedKeywords(keywords: string[]) {
  const cleaned: string[] = [];
  for (const keyword of keywords) {
    const text = keyword.replace(/\s+/g, " ").trim();
    if (text.length < 2 || text.length > 60) continue;
    if (!isJobSkill(text)) continue;
    if (cleaned.some((existing) => sameConcept(existing, text) || existing.toLowerCase() === text.toLowerCase())) {
      continue;
    }
    cleaned.push(text);
    if (cleaned.length >= 25) break;
  }
  return cleaned;
}

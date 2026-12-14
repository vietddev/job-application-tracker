import { createHash } from "node:crypto";
import { evidenceClauses, supports } from "@/lib/ats/evidence";
import { DICTIONARY } from "@/lib/ats/lexicon";
import {
  FLUFF,
  STOPWORDS,
  expandPhrases,
  indexText,
  keywordMatches,
  qualificationGroups,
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
  const clauses = evidenceClauses(text);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const keyword of keywords) {
    if (clauses.some((clause) => supports(keyword, clause))) matched.push(keyword);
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
  if (tokens.length === 0 || term.toLowerCase() === "development") return false;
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

const PRETTY: Record<string, string> = {
  "power bi": "Power BI",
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

export type Requirement = {
  term: string;
  priority: "required" | "standard" | "optional";
  minimumYears?: number;
  recentYears?: number;
  level?: string;
};

const priorityValue = { required: 3, standard: 2, optional: 1 };
const required = /\b(?:mandatory|must(?:[- ]have)?|required|essential|vaaditaan|edellytämme)\b/i;
const optional = /\b(?:optional|nice[- ]to[- ]have|preferred|bonus|a plus|eduksi|plussaa)\b/i;
const excluded = /\b(?:not (?:required|needed|mandatory|necessary|essential|used)|no (?:need|requirement) for|do(?:n't| not) (?:need|require)|ei (?:vaadita|tarvita|edellytetä))\b|^no\b.*\b(?:required|needed|necessary)\b/i;
const context = /^(?:about (?:us|(?:our|the) (?:company|team))|benefits|perks|what we offer|how to apply|we offer|tarjoamme)\b/i;
const baseSkills = [...DICTIONARY, "phd"];

function constraints(text: string): Partial<Requirement> {
  const recent = /(?:last|past|within)\s+(\d+)\s+years?/i.exec(text);
  const duration = /(\d+)\+?\s*(?:years?|yrs?|vuotta)\b/i.exec(text);
  const level = /\b[ABC][12]\b/i.exec(text);
  if (recent) return { recentYears: Number(recent[1]) };
  return {
    ...(duration && { minimumYears: Number(duration[1]) }),
    ...(level && { level: level[0].toUpperCase() }),
  };
}

function splitPriorities(line: string) {
  const parts = line.split(/,\s*|\s+(?:and|or)\s+/i);
  const groups: string[] = [];
  for (const part of parts) {
    const previous = groups.at(-1)?.replace(/^(?:must[- ]have|required|nice to have|optional|preferred|bonus)\s*:\s*/i, "");
    // "Python and SQL not required" shares one exclusion. "Python required
    // and Docker optional" has two distinct priorities.
    if (!previous || required.test(previous) || optional.test(previous) || excluded.test(previous) ||
        /\bis (?:not |a )?(?:required|needed|optional|preferred|plus|mandatory)\b/i.test(part)) {
      groups.push(part);
    } else {
      groups[groups.length - 1] += ", " + part;
    }
  }
  return groups;
}

/** Split on requirement boundaries, preserving lists such as "Python, SQL and Docker". */
function postingClauses(jobDescription: string) {
  const clauses: ({ line: string; section: Requirement["priority"] } | null)[] = [];
  let section: Requirement["priority"] | "context" = "standard";
  const fragments = jobDescription
    .replace(/[ \t]+/g, " ")
    .replace(/ (?=(?:nice to have|bonus|must have|required|optional)\s*:)/gi, "; ")
    .split(/\r?\n|[;!?]+|\.(?=\s|$)|\s+(?:but|whereas)\s+/i);
  for (const raw of fragments.flatMap(splitPriorities).flatMap(qualificationGroups)) {
    let line = raw.trim().replace(/^[-•*]\s*/, "");
    if (!line) continue;
    const heading = /^(requirements?|qualifications|must[- ]haves?|required(?: skills)?|essential skills|vaatimukset|nice[- ]to[- ]haves?|bonus|optional|preferred(?: qualifications)?|eduksi)\b\s*[:–-]?\s*/i.exec(line);
    if (heading) {
      section = optional.test(heading[1]) ? "optional" : "required";
      line = line.slice(heading[0].length);
    } else if (context.test(line)) {
      section = "context";
    } else if (/^(?:responsibilities|the role|your tasks|duties|what you'll do)\b/i.test(line)) {
      section = "standard";
    }
    if (section === "context" && (required.test(line) || optional.test(line) || excluded.test(line))) {
      section = "standard";
    }
    if (!line || section === "context" ||
        /\b(?:other teams?|another team|our team uses|we offer|you won't need)\b/i.test(line)) {
      clauses.push(null);
      continue;
    }
    clauses.push({ line, section });
  }
  return clauses;
}

// Learn repeated phrases from the same eligible clauses as individual requirements.
// Commas, line breaks and lists of distinct known skills must not create new terms.
function repeatedSkills(clauses: ReturnType<typeof postingClauses>) {
  const counts = new Map<string, number>();
  const stems = dictionaryStems();
  for (const clause of clauses) {
    if (!clause || excluded.test(clause.line)) continue;
    for (const part of clause.line.split(/[,/|:()]/)) {
      const tokens = tokenize(part);
      for (const size of [2, 3]) {
        for (let start = 0; start + size <= tokens.length; start++) {
          const words = tokens.slice(start, start + size);
          if (new Set(words).size !== size || words.some((word) => STOPWORDS.has(word) || FLUFF.has(word) ||
              (!stems.has(word) && !stems.has(stem(word))))) continue;
          const phrase = words.join(" ");
          counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
        }
      }
    }
  }
  const phrases: string[] = [];
  for (const [phrase, count] of counts) {
    if (count < 2 || isDictionaryTerm(phrase) || !isJobSkill(phrase)) continue;
    if (phrase.split(" ").every(isDictionaryTerm)) continue;
    phrases.push(phrase);
  }
  return phrases;
}

export function extractRequirements(jobDescription: string) {
  const found = new Map<string, Requirement>();
  const review = new Set<string>();
  let previous: Requirement[] = [];
  const removed = new Set<string>();
  const clauses = postingClauses(jobDescription);
  const skills = [...baseSkills, ...repeatedSkills(clauses)].sort((left, right) => right.length - left.length);
  for (const clause of clauses) {
    if (!clause) {
      previous = [];
      continue;
    }
    const { line, section } = clause;
    const index = indexText(line);
    if (excluded.test(line)) {
      for (const skill of skills) {
        if (!keywordMatches(skill, index)) continue;
        const term = skill === "phd" ? "PhD" : pretty(skill);
        removed.add(term);
        found.delete(term);
      }
      previous = [];
      continue;
    }
    const priority = optional.test(line) ? "optional" : required.test(line) ? "required" : section;
    const limits = constraints(line);
    const current: Requirement[] = [];
    for (const skill of skills) {
      if (!keywordMatches(skill, index)) continue;
      if (skill === "development") continue;
      if (current.some(({ term }) => coveredBy(term, skill) || sameConcept(term, skill))) continue;
      const term = skill === "phd" ? "PhD" : pretty(skill);
      if (removed.has(term)) continue;
      const existing = found.get(term);
      const item = existing ?? { term, priority };
      if (priorityValue[priority] > priorityValue[item.priority]) item.priority = priority;
      Object.assign(item, limits);
      found.set(term, item);
      current.push(item);
    }
    // A standalone qualification can describe the preceding list.
    if (!current.length && Object.keys(limits).length) {
      for (const item of previous) Object.assign(item, limits);
    }
    if (priority !== "standard") {
      for (const part of line.split(/[,/]| and | or /i)) {
        const name = part.trim();
        if (review.size < 12 && /^[\p{Lu}][\p{L}\d+#.-]{1,39}$/u.test(name) &&
            !skills.some((term) => keywordMatches(term, indexText(name))) && !STOPWORDS.has(name.toLowerCase())) {
          review.add(name);
        }
      }
    }
    if (review.size < 12 && /\b(?:residency|sponsorship|right to work|citizenship|visa)\b/i.test(line)) review.add(line.slice(0, 140));
    previous = current;
  }
  const requirements = [...found.values()].sort((a, b) =>
    priorityValue[b.priority] - priorityValue[a.priority] || a.term.localeCompare(b.term),
  );
  return { requirements, review: [...review] };
}

export function extractKeywordsHeuristic(jobDescription: string) {
  return extractRequirements(jobDescription).requirements.map(({ term }) => term);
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

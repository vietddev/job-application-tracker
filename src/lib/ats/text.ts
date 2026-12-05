const SUFFIXES = ["ingly", "ing", "ers", "er", "ied", "ies", "ed", "es", "ly", "s"] as const;

export const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "as",
  "at",
  "by",
  "from",
  "into",
  "our",
  "your",
  "you",
  "we",
  "they",
  "their",
  "this",
  "that",
  "these",
  "those",
  "is",
  "are",
  "be",
  "been",
  "being",
  "was",
  "were",
  "will",
  "can",
  "may",
  "able",
  "about",
  "across",
  "within",
  "using",
  "use",
  "used",
  "including",
  "include",
  "such",
  "than",
  "then",
  "also",
  "not",
  "but",
  "if",
  "it",
  "its",
  "who",
  "whom",
  "which",
  "what",
  "when",
  "where",
  "how",
  "all",
  "any",
  "each",
  "other",
  "more",
  "most",
  "some",
  "own",
  "same",
  "both",
  "per",
  "via",
  "plus",
]);

export const FLUFF = new Set([
  "experience",
  "experienced",
  "years",
  "year",
  "strong",
  "ability",
  "requirements",
  "requirement",
  "responsibilities",
  "responsibility",
  "looking",
  "opportunity",
  "team",
  "teams",
  "role",
  "roles",
  "work",
  "working",
  "skills",
  "skill",
  "preferred",
  "required",
  "must",
  "well",
  "related",
  "environment",
  "candidate",
  "candidates",
  "position",
  "positions",
  "job",
  "description",
  "join",
  "company",
  "hiring",
  "ideal",
  "bonus",
  "nice",
  "have",
  "has",
  "had",
  "our",
  "were",
  "youll",
  "you'll",
  "we're",
  "we're",
  "ability",
  "including",
  "across",
  "within",
  "partner",
  "partners",
  "people",
  "someone",
  "who",
]);

/** Equivalent phrases. Comparison uses these; it does not ask a model. */
const SYNONYM_GROUPS: string[][] = [
  ["javascript", "js"],
  ["typescript", "ts"],
  ["kubernetes", "k8s"],
  ["react", "reactjs", "react.js"],
  ["node", "nodejs", "node.js"],
  ["postgresql", "postgres"],
  ["next.js", "nextjs"],
  ["machine learning", "ml"],
  ["user experience", "ux"],
  ["user interface", "ui"],
  ["amazon web services", "aws"],
  ["search engine optimization", "seo"],
  ["continuous integration", "ci/cd", "cicd"],
  ["artificial intelligence", "ai"],
];

export function normalizeRaw(text: string) {
  return text
    .toLowerCase()
    .replace(/ci\/cd/g, "cicd")
    .replace(/c\+\+/g, "cplusplus")
    .replace(/c#/g, "csharp")
    .replace(/node\.js/g, "nodejs")
    .replace(/react\.js/g, "reactjs")
    .replace(/next\.js/g, "nextjs")
    .replace(/&/g, " and ");
}

export function tokenize(text: string) {
  return normalizeRaw(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function stemVariants(raw: string) {
  const token = raw.toLowerCase();
  const variants = new Set<string>([token]);
  if (token.length > 4 && token.endsWith("e")) variants.add(token.slice(0, -1));

  for (const suffix of SUFFIXES) {
    if (token.length <= suffix.length + 2 || !token.endsWith(suffix)) continue;
    let base = token.slice(0, -suffix.length);
    if ((suffix === "ies" || suffix === "ied") && base.length > 0) base += "y";
    const last = base.at(-1);
    const before = base.at(-2);
    if (base.length >= 3 && last && last === before && /[^aeiou]/.test(last)) {
      variants.add(base.slice(0, -1));
    }
    variants.add(base);
    if (base.length > 3) {
      variants.add(base.endsWith("e") ? base.slice(0, -1) : `${base}e`);
    }
  }
  return [...variants];
}

export function tokensShareStem(left: string, right: string) {
  const rightVariants = new Set(stemVariants(right));
  return stemVariants(left).some((variant) => rightVariants.has(variant));
}

export type TextIndex = {
  tokens: string[];
};

export function indexText(text: string): TextIndex {
  return { tokens: tokenize(text) };
}

export function expandPhrases(keyword: string) {
  const canonical = tokenize(keyword).join(" ");
  if (!canonical) return [];
  const phrases = new Set<string>([canonical]);
  for (const group of SYNONYM_GROUPS) {
    const normalized = group.map((item) => tokenize(item).join(" "));
    if (normalized.includes(canonical)) {
      for (const item of normalized) phrases.add(item);
    }
  }
  return [...phrases];
}

function phraseInIndex(phrase: string, index: TextIndex) {
  const parts = tokenize(phrase);
  if (parts.length === 0) return false;
  if (parts.length > index.tokens.length) return false;
  for (let start = 0; start <= index.tokens.length - parts.length; start += 1) {
    let matched = true;
    for (let offset = 0; offset < parts.length; offset += 1) {
      if (!tokensShareStem(parts[offset], index.tokens[start + offset])) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

export function keywordMatches(keyword: string, index: TextIndex) {
  return expandPhrases(keyword).some((phrase) => phraseInIndex(phrase, index));
}

export function sameConcept(left: string, right: string) {
  const phrases = new Set(expandPhrases(left));
  return expandPhrases(right).some((phrase) => phrases.has(phrase));
}

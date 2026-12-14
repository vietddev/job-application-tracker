import { finnishTokens } from "@/lib/ats/finnish";

const SUFFIXES = [
  "ational",
  "ization",
  "isation",
  "iveness",
  "fulness",
  "ousness",
  "ation",
  "ments",
  "ment",
  "ings",
  "ingly",
  "ista",
  "issa",
  "ing",
  "ers",
  "sta",
  "ssa",
  "lta",
  "lla",
  "lle",
  "iin",
  "er",
  "ied",
  "ies",
  "ness",
  "ed",
  "es",
  "ly",
  "s",
] as const;

const FINNISH_CASES = new Set(["ista", "issa", "sta", "ssa", "lta", "lla", "lle", "iin"]);

/** Words that never describe a skill. Matching still sees them; extraction skips them. */
export const STOPWORDS = new Set([
  "a",
  "about",
  "above",
  "across",
  "after",
  "again",
  "against",
  "all",
  "almost",
  "along",
  "already",
  "also",
  "although",
  "always",
  "am",
  "among",
  "an",
  "and",
  "another",
  "any",
  "anybody",
  "anyone",
  "anything",
  "are",
  "around",
  "as",
  "at",
  "be",
  "because",
  "been",
  "before",
  "being",
  "below",
  "between",
  "both",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "doing",
  "down",
  "during",
  "each",
  "either",
  "else",
  "enough",
  "especially",
  "etc",
  "even",
  "ever",
  "every",
  "everybody",
  "everyone",
  "everything",
  "few",
  "for",
  "from",
  "further",
  "had",
  "has",
  "have",
  "having",
  "he",
  "her",
  "here",
  "hers",
  "herself",
  "him",
  "himself",
  "his",
  "how",
  "i",
  "if",
  "in",
  "including",
  "into",
  "is",
  "it",
  "its",
  "itself",
  "just",
  "least",
  "less",
  "let",
  "like",
  "many",
  "may",
  "me",
  "might",
  "more",
  "most",
  "much",
  "must",
  "my",
  "myself",
  "neither",
  "no",
  "nor",
  "not",
  "now",
  "of",
  "off",
  "often",
  "on",
  "once",
  "only",
  "or",
  "other",
  "our",
  "ours",
  "ourselves",
  "out",
  "over",
  "own",
  "per",
  "plus",
  "rather",
  "same",
  "several",
  "she",
  "should",
  "so",
  "some",
  "someone",
  "something",
  "such",
  "than",
  "that",
  "the",
  "their",
  "theirs",
  "them",
  "themselves",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "to",
  "too",
  "under",
  "until",
  "up",
  "upon",
  "us",
  "very",
  "via",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "whom",
  "whose",
  "why",
  "will",
  "with",
  "within",
  "without",
  "would",
  "you",
  "your",
  "yours",
  "yourself",
  "yourselves",
  // Finnish function words and ad phrasing.
  "alkaen",
  "edellytamme",
  "eduksi",
  "etsimme",
  "etta",
  "haemme",
  "haetaan",
  "hakee",
  "heti",
  "ja",
  "joka",
  "jos",
  "jotka",
  "kanssa",
  "kiinnostunut",
  "kun",
  "me",
  "meilla",
  "mutta",
  "myos",
  "noin",
  "odotamme",
  "olet",
  "olla",
  "on",
  "ovat",
  "plussaa",
  "seka",
  "sina",
  "sinua",
  "sinulla",
  "sinulta",
  "tai",
  "toivomme",
]);

/** Job-ad filler. These are not skills, even when a posting repeats them. */
export const FLUFF = new Set([
  "ability",
  "abilities",
  "able",
  "about",
  "active",
  "actively",
  "applicant",
  "applicants",
  "application",
  "apply",
  "background",
  "bachelor",
  "bachelors",
  "bonus",
  "candidate",
  "candidates",
  "company",
  "currently",
  "daily",
  "day",
  "degree",
  "degrees",
  "demonstrated",
  "description",
  "eager",
  "environment",
  "environments",
  "equivalent",
  "excellent",
  "exceptional",
  "expect",
  "expectation",
  "expectations",
  "expected",
  "expecting",
  "experience",
  "experienced",
  "experiences",
  "familiar",
  "familiarity",
  "fast",
  "field",
  "fields",
  "good",
  "great",
  "growing",
  "growth",
  "have",
  "high",
  "higher",
  "highly",
  "hiring",
  "ideal",
  "ideally",
  "including",
  "industry",
  "industries",
  "intern",
  "internship",
  "job",
  "jobs",
  "join",
  "knowledge",
  "looking",
  "master",
  "masters",
  "motivated",
  "motivation",
  "near",
  "nearing",
  "nice",
  "opportunity",
  "opportunities",
  "outstanding",
  "paced",
  "passion",
  "passionate",
  "people",
  "phd",
  "plus",
  "position",
  "positions",
  "preferred",
  "previous",
  "previously",
  "proven",
  "qualification",
  "qualifications",
  "related",
  "relevant",
  "required",
  "requirement",
  "requirements",
  "responsibilities",
  "responsibility",
  "role",
  "roles",
  "skill",
  "skills",
  "solid",
  "someone",
  "strong",
  "stronger",
  "successful",
  "team",
  "teams",
  "thrive",
  "understanding",
  "various",
  "week",
  "weekly",
  "well",
  "willing",
  "willingness",
  "work",
  "worked",
  "working",
  "works",
  "world",
  "year",
  "years",
  "youll",
  // Finnish posting words: "experience", "skill", "work", "language", "requirements".
  "kokemus",
  "taito",
  "tyo",
  "kieli",
  "vaatimus",
  "vaatimukset",
  "osaaminen",
  "osaamista",
  "tehtava",
  "tehtavat",
  "hyva",
  "hyvaa",
  "hyvat",
  "tyontekija",
  "tyopaikka",
  "tyoaika",
]);

/**
 * Equivalent phrases. Comparison uses these; it does not ask a model.
 * Each group is stored already tokenised so "Node.js" and "CI/CD" line up with tokenize().
 */
const SYNONYM_GROUPS: string[][] = [
  ["phd", "ph.d", "doctoral degree", "doctorate"],
  ["javascript", "js"],
  ["typescript", "ts"],
  ["kubernetes", "k8s"],
  ["react", "reactjs", "react.js"],
  ["react native", "reactnative"],
  ["node", "nodejs", "node.js"],
  ["postgresql", "postgres"],
  ["next.js", "nextjs"],
  ["machine learning", "ml"],
  ["deep learning", "dl"],
  ["user experience", "ux"],
  ["user interface", "ui"],
  ["amazon web services", "aws"],
  ["google cloud", "google cloud platform", "gcp"],
  ["search engine optimization", "seo"],
  ["continuous integration", "continuous delivery", "continuous deployment", "ci/cd", "cicd"],
  ["artificial intelligence", "ai"],
  ["natural language processing", "nlp"],
  ["large language model", "large language models", "llm", "llms"],
  ["cuda", "gpu", "gpus", "nvidia cuda"],
  ["scikit-learn", "sklearn", "scikit learn"],
  ["tensorflow", "tf"],
  ["pytorch", "torch"],
  ["github actions", "gh actions"],
  ["object-oriented programming", "object oriented programming", "oop"],
  ["a/b testing", "ab testing", "a b testing"],
  ["c++", "cplusplus"],
  ["c#", "csharp", "c sharp"],
  ["golang", "go lang"],
  ["nodejs", "node js"],
  ["rest", "rest api", "restful", "restful api"],
  [".net", "dotnet", "dot net"],
  ["customer service", "customer services", "asiakaspalvelu", "asiakaspalvelua", "asiakaspalvelussa"],
  ["cash handling", "cashier", "cash register", "kassa", "kassatyo", "kassatyontekija", "kateiskassa"],
  ["pos", "till", "point of sale", "kassa", "kassajarjestelma", "kassakone"],
  ["hygiene passport", "hygiene pass", "hygieniapassi", "hygieniapassin"],
  ["alcohol passport", "anniskelupassi", "anniskelupassin", "alcohol license", "alcohol licence"],
  ["food safety", "elintarvikehygienia", "omavalvonta"],
  ["cleaning", "siivous", "siivooja", "ikkunanpesu", "home cleaning", "office cleaning"],
  ["housekeeping", "hotellisiivous", "hotel cleaning"],
  ["cleaning chemicals", "puhdistusaineet"],
  ["dishwashing", "tiskaus", "tiskaaja", "tiskari"],
  ["kitchen", "keittio", "kitchen work"],
  ["barista", "baristat"],
  ["espresso", "espresson"],
  ["cafe", "kahvila", "kahvilaan", "coffee shop"],
  ["warehouse", "varasto", "varastotyo", "varastotyontekija"],
  ["forklift", "trukki", "trukkikortti"],
  ["picking", "order picking", "keraily", "keraileminen"],
  ["packing", "pakkaus", "pakkaaminen"],
  ["delivery", "kuljetus", "jakelu"],
  ["driving licence", "driving license", "driver licence", "ajokortti", "b ajokortti", "b licence", "b license", "b-kortti"],
  ["shift work", "shifts", "vuorotyo", "vuoro", "shift"],
  ["weekends", "weekend", "viikonloppu"],
  ["evenings", "evening", "illat", "ilta"],
  ["mornings", "morning", "aamu", "aamut"],
  ["teamwork", "team work", "tiimityo"],
  ["punctuality", "punctual", "tasmallisyys"],
  ["finnish", "suomi", "suomen kieli", "finnish language"],
  ["english", "englanti", "englannin kieli", "english language"],
  ["swedish", "ruotsi", "ruotsin kieli", "swedish language"],
  ["work permit", "tyolupa", "oleskelulupa"],
  ["availability", "saatavuus", "available"],
  ["flexible schedule", "flexible hours", "joustava", "joustava tyoaika"],
  ["shelf stocking", "stocking shelves", "hyllytys", "hyllyttaminen"],
  ["inventory", "inventointi", "varastonhallinta"],
  ["merchandising", "esillepano"],
  ["restaurant", "ravintola"],
];

/** Irregular families a suffix strip does not connect on its own. */
const LEMMA_GROUPS: string[][] = [
  ["develop", "developer", "developers", "developed", "developing", "development", "developments"],
  ["design", "designer", "designers", "designed", "designing"],
  ["manage", "manager", "managers", "managed", "managing", "management"],
  ["engineer", "engineers", "engineering"],
  ["lead", "leader", "leaders", "leading", "leadership", "led"],
  ["analyze", "analyse", "analysis", "analyst", "analysts", "analyzing", "analysing", "analyzed", "analysed"],
  ["collaborate", "collaboration", "collaborating", "collaborative", "collaborator"],
  ["communicate", "communication", "communicating", "communicator"],
  ["research", "researcher", "researchers", "researching"],
];

const LEMMA_CANONICAL = new Map<string, string>();
for (const group of LEMMA_GROUPS) {
  for (const word of group) LEMMA_CANONICAL.set(word, group[0]);
}

export function normalizeRaw(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ci\/cd/g, "cicd")
    .replace(/c\+\+\d*/g, "cplusplus")
    .replace(/\bpython\d+(?:\.\d+)?\b/g, "python")
    .replace(/c#/g, "csharp")
    .replace(/node\.js/g, "nodejs")
    .replace(/react\.js/g, "reactjs")
    .replace(/next\.js/g, "nextjs")
    .replace(/scikit-learn/g, "sklearn")
    .replace(/a\/b/g, "ab")
    .replace(/\.net/g, "dotnet")
    .replace(/&/g, " and ");
}

export function tokenize(text: string) {
  return normalizeRaw(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    // Finnish case endings and compounds collapse to base words ("siivouskokemusta" -> "siivous kokemus").
    .flatMap((token) => finnishTokens(token));
}

function addSuffixStems(token: string, variants: Set<string>, depth: number) {
  variants.add(token);
  if (depth > 2) return;
  if (token.length > 4 && token.endsWith("e")) variants.add(token.slice(0, -1));

  for (const suffix of SUFFIXES) {
    if (token.length <= suffix.length + 2 || !token.endsWith(suffix)) continue;
    let base = token.slice(0, -suffix.length);
    if ((suffix === "ies" || suffix === "ied") && base.length > 0) base += "y";
    // "engineer" ends in "er" but the stem is not "engine".
    if ((suffix === "er" || suffix === "ers") && base.endsWith("e")) continue;
    if (FINNISH_CASES.has(suffix) && base.length < 5) continue;
    const last = base.at(-1);
    const before = base.at(-2);
    if (base.length >= 3 && last && last === before && /[^aeiou]/.test(last)) {
      variants.add(base.slice(0, -1));
    }
    if (base.length < 3) continue;
    variants.add(base);
    if (base.length > 3) {
      variants.add(base.endsWith("e") ? base.slice(0, -1) : `${base}e`);
    }
    addSuffixStems(base, variants, depth + 1);
  }
}

/** Light Porter-style stem plus a few irregular families (develop/developer/development). */
export function stem(raw: string) {
  const token = raw.toLowerCase();
  const canonical = LEMMA_CANONICAL.get(token);
  if (canonical) return canonical;
  const variants = stemVariants(token).filter((item) => item.length >= 3);
  return variants.reduce((best, item) => (item.length < best.length ? item : best), token);
}

const stemCache = new Map<string, string[]>();

export function stemVariants(raw: string) {
  const token = raw.toLowerCase();
  const cached = stemCache.get(token);
  if (cached) return cached;
  const variants = new Set<string>([token]);
  addSuffixStems(token, variants, 0);
  const canonical = LEMMA_CANONICAL.get(token);
  if (canonical) {
    const group = LEMMA_GROUPS.find((entry) => entry[0] === canonical);
    for (const word of group ?? []) variants.add(word);
  }
  const list = [...variants];
  if (stemCache.size >= 10000) stemCache.clear();
  stemCache.set(token, list);
  return list;
}

export function tokensShareStem(left: string, right: string) {
  if (left === right) return true;
  const leftCanonical = LEMMA_CANONICAL.get(left.toLowerCase());
  const rightCanonical = LEMMA_CANONICAL.get(right.toLowerCase());
  if (leftCanonical && leftCanonical === rightCanonical) return true;
  const rightVariants = stemVariants(right);
  return stemVariants(left).some((variant) => rightVariants.includes(variant));
}

export type TextIndex = {
  tokens: string[];
};

export function indexText(text: string): TextIndex {
  return { tokens: tokenize(text) };
}

const phraseCache = new Map<string, string[]>();

export function expandPhrases(keyword: string) {
  const canonical = tokenize(keyword).join(" ");
  const cached = phraseCache.get(canonical);
  if (cached) return cached;
  if (!canonical) return [];
  const phrases = new Set<string>([canonical]);
  for (const group of SYNONYM_GROUPS) {
    const normalized = group.map((item) => tokenize(item).join(" "));
    if (normalized.includes(canonical)) {
      for (const item of normalized) phrases.add(item);
    }
  }
  const list = [...phrases];
  phraseCache.set(canonical, list);
  return list;
}

function windowMatches(parts: string[], index: TextIndex, start: number) {
  if (start < 0 || start + parts.length > index.tokens.length) return false;
  for (let offset = 0; offset < parts.length; offset += 1) {
    if (!tokensShareStem(parts[offset], index.tokens[start + offset])) return false;
  }
  return true;
}

function phraseInIndex(phrase: string, index: TextIndex) {
  const parts = tokenize(phrase);
  if (parts.length === 0 || parts.length > index.tokens.length) return false;
  for (let start = 0; start <= index.tokens.length - parts.length; start += 1) {
    if (windowMatches(parts, index, start)) return true;
  }
  return false;
}

/**
 * Generic words that sit in front of a real skill ("software development", "web development").
 * The skill still matches when the CV only has the core word ("developer").
 */
const PHRASE_MODIFIERS = new Set([
  "software",
  "web",
  "application",
  "applications",
  "technical",
  "digital",
  "mobile",
  "cloud",
]);

function coresMatch(keyword: string, index: TextIndex) {
  const parts = tokenize(keyword);
  if (parts.length < 2) return false;
  const cores = parts.filter((part) => !PHRASE_MODIFIERS.has(part));
  if (cores.length === 0 || cores.length === parts.length) return false;
  return cores.every((core) => index.tokens.some((token) => tokensShareStem(core, token)));
}

export function keywordMatches(keyword: string, index: TextIndex, loose = false) {
  if (expandPhrases(keyword).some((phrase) => phraseInIndex(phrase, index))) return true;
  // "software development" can match a CV that only says "developer".
  // Extraction stays strict so "engineering" alone does not become "software engineering".
  return loose && coresMatch(keyword, index);
}

export function sameConcept(left: string, right: string) {
  const phrases = new Set(expandPhrases(left));
  if (expandPhrases(right).some((phrase) => phrases.has(phrase))) return true;
  const leftTokens = tokenize(left);
  const rightTokens = tokenize(right);
  if (leftTokens.length === 1 && rightTokens.length === 1) {
    return tokensShareStem(leftTokens[0], rightTokens[0]);
  }
  return false;
}

const REQUIREMENT_HEADING =
  /^(requirements|qualifications|what you(?:'|’)ll (?:need|bring)|what we(?:'|’)re looking for|must[- ]haves?|required skills|nice to haves?|preferred qualifications|about you|who you are)\b[:\s-]*/i;

const SECTION_END =
  /^(responsibilities|about the (?:role|company|team)|what you(?:'|’)ll do|benefits|about us|the role|overview|how to apply)\b/i;

/** Lines under a requirements-style heading, including text that follows "Requirements:" on the same line. */
export function requirementsText(jobDescription: string) {
  const kept: string[] = [];
  let capturing = false;
  for (const line of jobDescription.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const heading = REQUIREMENT_HEADING.exec(trimmed);
    if (heading && trimmed.length < 160) {
      capturing = true;
      const rest = trimmed.slice(heading[0].length).trim();
      if (rest) kept.push(rest);
      continue;
    }
    if (capturing && SECTION_END.test(trimmed) && trimmed.length < 80) {
      capturing = false;
      continue;
    }
    if (capturing) kept.push(trimmed);
  }
  return kept.join("\n");
}

/** Keep shared lists intact, but separate independently qualified skills on one line. */
export function qualificationGroups(line: string) {
  const parts = line.split(/\s*(?:,|\band\b|&)\s*/i);
  if (parts.length === 1) return [line];
  const level = /\b[ABC][12]\b/i;
  const duration = /\b\d+(?:\.\d+)?\+?\s*(?:years?|yrs?|months?|weeks?|days?|vuotta)\b/i;
  if (parts.some((part) => level.test(part)) ||
      parts.slice(0, -1).some((part) => duration.test(part))) {
    return parts.filter(Boolean);
  }
  return [line];
}

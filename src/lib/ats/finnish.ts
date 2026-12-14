/**
 * Light Finnish analysis for job ads and CVs.
 *
 * Finnish inflects and compounds words, so "siivouskokemus", "kotisiivousta",
 * "viikonloppuvuorot" and "suomen kielen taito" never equal the base forms in
 * the synonym table. Instead of listing every form, each known word has a stem
 * (the part that stays the same across cases, after consonant gradation) and a
 * lemma (the dictionary form the rest of the matcher uses).
 *
 * A token is rewritten only when it is built from known stems:
 * 1. stem + a short case ending      ("kielen" -> "kieli", "siivousta" -> "siivous")
 * 2. known lemma + another word      ("siivouskokemus" -> "siivous kokemus")
 * 3. unknown head + known word       ("kotisiivous" -> "koti siivous")
 * Anything else, including all English words, is returned unchanged.
 */

type Entry = { lemma: string; stems: string[] };

const ENTRIES: Entry[] = [
  { lemma: "siivous", stems: ["siivo"] },
  { lemma: "kassa", stems: ["kassa"] },
  { lemma: "asiakaspalvelu", stems: ["asiakaspalvel"] },
  { lemma: "hygieniapassi", stems: ["hygieniapass"] },
  { lemma: "anniskelupassi", stems: ["anniskelupass"] },
  { lemma: "viikonloppu", stems: ["viikonlop"] },
  { lemma: "vuoro", stems: ["vuoro"] },
  { lemma: "suomi", stems: ["suomi", "suome"] },
  { lemma: "englanti", stems: ["englant", "englann"] },
  { lemma: "ruotsi", stems: ["ruotsi", "ruotsa"] },
  { lemma: "kieli", stems: ["kieli", "kiele", "kielt"] },
  { lemma: "taito", stems: ["taito", "taido", "taita"] },
  { lemma: "kokemus", stems: ["kokemu"] },
  { lemma: "ilta", stems: ["ilta", "illat", "illoi"] },
  { lemma: "aamu", stems: ["aamu"] },
  { lemma: "barista", stems: ["barista"] },
  { lemma: "kahvila", stems: ["kahvil"] },
  { lemma: "ravintola", stems: ["ravintol"] },
  { lemma: "keittio", stems: ["keittio"] },
  { lemma: "tiskaus", stems: ["tiska"] },
  { lemma: "varasto", stems: ["varasto"] },
  { lemma: "trukki", stems: ["trukki", "trukin", "trukke"] },
  { lemma: "keraily", stems: ["kerail", "keraam", "keraaj"] },
  { lemma: "pakkaus", stems: ["pakkau", "pakkaa", "pakkaam"] },
  { lemma: "kuljetus", stems: ["kuljetu", "kuljetuk"] },
  { lemma: "jakelu", stems: ["jakelu"] },
  { lemma: "ajokortti", stems: ["ajokort"] },
  { lemma: "tyolupa", stems: ["tyolup", "tyoluv"] },
  { lemma: "oleskelulupa", stems: ["oleskelulup", "oleskeluluv"] },
  { lemma: "hyllytys", stems: ["hyllyt"] },
  { lemma: "inventointi", stems: ["inventoin"] },
  { lemma: "omavalvonta", stems: ["omavalvon"] },
  { lemma: "elintarvikehygienia", stems: ["elintarvikehygien"] },
  { lemma: "tasmallisyys", stems: ["tasmalli"] },
  { lemma: "tiimityo", stems: ["tiimityo"] },
  { lemma: "joustava", stems: ["joustav"] },
  { lemma: "tyo", stems: ["tyo"] },
  { lemma: "saatavuus", stems: ["saatavu"] },
  { lemma: "ikkunanpesu", stems: ["ikkunanpes"] },
  { lemma: "koti", stems: ["koti", "kodi"] },
  { lemma: "hotelli", stems: ["hotelli", "hotelle"] },
];

/** Longest case or possessive ending allowed after a stem ("-uksessa", "-puisin"). */
const MAX_ENDING = 6;
/** Words this short are too ambiguous to find inside an unknown compound. */
const MIN_TAIL_LEMMA = 5;
const MIN_HEAD = 3;

const BY_STEM = ENTRIES.flatMap((entry) => entry.stems.map((stem) => ({ stem, lemma: entry.lemma }))).sort(
  (left, right) => right.stem.length - left.stem.length,
);
const LEMMAS = [...new Set(ENTRIES.map((entry) => entry.lemma))].sort((left, right) => right.length - left.length);

/** "kielen" -> "kieli". Only a known stem plus a short ending counts. */
/** Finnish endings never use these letters, so "kassandra" is not a form of "kassa". */
const NOT_AN_ENDING = /[bcdfgqwxz]/;

function inflected(token: string): string | null {
  for (const { stem, lemma } of BY_STEM) {
    if (!token.startsWith(stem)) continue;
    const ending = token.slice(stem.length);
    if (ending.length <= MAX_ENDING && !NOT_AN_ENDING.test(ending)) return lemma;
  }
  return null;
}

const cache = new Map<string, string[]>();

function analyze(token: string, depth: number): string[] | null {
  const single = inflected(token);
  // A compound that starts with a full lemma wins over reading the rest as an ending.
  for (const lemma of LEMMAS) {
    if (lemma.length < 3 || !token.startsWith(lemma) || token.length - lemma.length < 3) continue;
    const rest = depth < 3 ? analyze(token.slice(lemma.length), depth + 1) : null;
    if (rest) return [lemma, ...rest];
  }
  if (single) return [single];
  if (depth === 0) {
    for (let start = MIN_HEAD; start <= token.length - MIN_TAIL_LEMMA; start += 1) {
      const tail = analyze(token.slice(start), depth + 1);
      // Keep the unknown head as its own word: "hotellisiivous" is "hotelli siivous", not just "siivous".
      if (tail && tail[0].length >= MIN_TAIL_LEMMA) return [token.slice(0, start), ...tail];
    }
  }
  return null;
}

/** Split and lemmatise one normalised token. Unknown tokens come back as they are. */
export function finnishTokens(token: string): string[] {
  if (token.length < 3 || /\d/.test(token)) return [token];
  const cached = cache.get(token);
  if (cached) return cached;
  const result = analyze(token, 0) ?? [token];
  cache.set(token, result);
  return result;
}

import type { Requirement } from "@/lib/ats/keywords";
import { indexText, keywordMatches, qualificationGroups, tokenize } from "@/lib/ats/text";
import { BULLET, hasContactSignal, sectionLines, stripContactFields } from "@/lib/cv/sections";

const denial = /\b(?:no|never|cannot|can't|unavailable|without|not(?! only)|lack(?:s|ing)?|haven't|hasn't|don't|didn't|isn't|unable|ei ole|en osaa|en puhu|en ole)\b/i;
const intent = /\b(?:planning to|plan to|hope to|hoping to|would like to|want to|interested in|looking for training|read about|currently learning|am learning|still learning|studying to learn|learning to|aim to|going to learn|intend to)\b/i;
const thirdParty = /\b(?:(?:(?:our|the|another|other|my) )?(?:other )?(?:team|colleagues?|client|employer|company|they) (?:uses?|used|works? with|requires?|needs?|knows?|built|developed))\b/i;
const copied = /^(?:requirements?|required skills|must[- ]have|nice to have|qualifications|we require)\b/i;
const change = /\s+(?=without\b)|\s+(?:but|however|whereas|although)\s+|(?:,\s*|\s+(?:and|or)\s+)(?=(?:i |we |no |never |not |without |cannot |can't |unavailable |our |they |planning |interested |plan |intend |want |hope |would |am |currently |learning |used |built |developed |have |hold |can |speak |available ))/i;

export function evidenceClauses(text: string) {
  const rows = sectionLines(text);
  const headed = rows.some((row) => row.key != null);
  const identity = rows.find((row) => row.body && !row.key && !hasContactSignal(row.body) && stripContactFields(row.body));
  const clauses = [];
  for (const { body, key, heading, line } of rows) {
    if (!body || key === "contact") continue;
    if (!key && (headed || rows.length > 1) && (hasContactSignal(body) ||
        (line === identity?.line && /^[\p{Lu}][\p{L}'-]*(?:\s+[\p{Lu}][\p{L}'-]*){0,3}$/u.test(body)))) continue;
    if (!key && headed && /^(?:name|email|address|phone|location)\s*:/i.test(body)) continue;
    const clean = stripContactFields(body.replace(BULLET, "$1")).replace(/[’]/g, "'");
    if (!clean || copied.test(clean)) continue;
    for (const sentence of clean.split(/[;!?]+|\.(?=\s|$)/)) {
      for (const fragment of sentence.split(change)) {
        const clause = fragment.trim();
        if (!clause || /^learning\b/i.test(clause) || copied.test(clause) || denial.test(clause) || intent.test(clause) || thirdParty.test(clause)) continue;
        for (const group of qualificationGroups(clause)) {
          clauses.push({ key, heading, line, clause: group, index: indexText(group) });
        }
      }
    }
  }
  return clauses;
}

type Clause = ReturnType<typeof evidenceClauses>[number];

export function supports(term: string, row: Clause) {
  // A generic developer title may imply development, never a particular type of writing or engineering.
  const genericDeveloper = /^software development$/i.test(term) && /\bdevelopers?\b/i.test(row.clause);
  if (!keywordMatches(term, row.index, genericDeveloper)) return false;
  return !(/^(go|rust|excel|react|rest|spring)$/i.test(term) &&
    /\b(?:go to|rust removal|excel at|react quickly|rest and relaxation|spring internship)\b/i.test(row.clause));
}

const durations: Record<string, number> = { year: 1, yr: 1, month: 1 / 12, week: 1 / 52, day: 1 / 365 };

function qualification(req: Requirement, clause: string) {
  if (req.minimumYears) {
    const duration = /\b(\d+(?:\.\d+)?)\+?\s*(year|yr|month|week|day)s?\b/i.exec(clause);
    if (!duration) return "Duration unclear";
    if (Number(duration[1]) * durations[duration[2].toLowerCase()] < req.minimumYears) return "Below requested duration";
  }
  if (req.recentYears) {
    const window = req.recentYears;
    const years = clause.match(/\b(?:19|20)\d{2}\b/g)?.map(Number) ?? [];
    const currentYear = new Date().getUTCFullYear();
    if (!years.length && !/\b(?:currently|present|current)\b/i.test(clause)) return "Recency unclear";
    if (years.length && !years.some((year) => year <= currentYear && year >= currentYear - window)) return "Outside requested period";
  }
  if (req.level) {
    const level = /\b[ABC][12]\b/i.exec(clause)?.[0].toUpperCase();
    if (!level) return "Language level unclear";
    if (level < req.level) return "Below requested language level";
  }
  return null;
}

export function evidenceFor(req: Requirement, clauses: Clause[]) {
  let best: { credit: number; work: number; line: number; section: string; note: string | null } | null = null;
  for (const row of clauses) {
    if (!supports(req.term, row)) continue;
    const work = row.key === "experience" || row.key === "projects";
    const list = work && /[,|]/.test(row.clause) && !/\b(?:and|for|with|in|using|used|built|created|developed|maintained)\b/i.test(row.clause);
    const note = qualification(req, row.clause) ?? (list ? "Listed without an example" : null);
    const credit = !note ? 1 : note === "Listed without an example" ? 0.75 : 0.5;
    const applied = work ? credit : 0;
    if (!best || credit > best.credit || (credit === best.credit && applied > best.work)) {
      best = { credit, work: applied, line: row.line, section: row.heading ?? "CV", note };
    }
  }
  return best;
}

export function titleCoverage(title: string, clauses: Clause[]) {
  const tokens = [...new Set(tokenize(title).filter((token) => token.length >= 3))];
  if (!tokens.length) return null;
  return tokens.filter((term) => clauses.some((row) =>
    (row.key === "experience" || row.key === "projects") && supports(term, row),
  )).length / tokens.length;
}

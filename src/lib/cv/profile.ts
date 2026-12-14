import {
  AVAILABILITY_TERMS,
  CERTIFICATE_TERMS,
  CLEANING_FIELD,
  HOSPITALITY_FIELD,
  LANGUAGE_TERMS,
  LOGISTICS_FIELD,
  RETAIL_FIELD,
  TECH_FIELD,
} from "@/lib/ats/lexicon";
import { indexText, keywordMatches } from "@/lib/ats/text";
import { sectionLines, stripContactFields } from "@/lib/cv/sections";

export type CvProfile = "tech" | "service";

export type JobField = "tech" | "hospitality" | "retail" | "cleaning" | "logistics";

const FIELD_TERMS: Record<JobField, readonly string[]> = {
  tech: TECH_FIELD,
  hospitality: HOSPITALITY_FIELD,
  retail: RETAIL_FIELD,
  cleaning: CLEANING_FIELD,
  logistics: LOGISTICS_FIELD,
};

const SERVICE_FIELDS: JobField[] = ["hospitality", "retail", "cleaning", "logistics"];

export function countTerms(text: string, terms: readonly string[]) {
  const index = indexText(text);
  return terms.filter((term) => keywordMatches(term, index)).length;
}

export function fieldScores(text: string) {
  return {
    tech: countTerms(text, TECH_FIELD),
    hospitality: countTerms(text, HOSPITALITY_FIELD),
    retail: countTerms(text, RETAIL_FIELD),
    cleaning: countTerms(text, CLEANING_FIELD),
    logistics: countTerms(text, LOGISTICS_FIELD),
  };
}

export function dominantField(text: string): JobField | null {
  const scores = fieldScores(text);
  const ranked = (Object.keys(FIELD_TERMS) as JobField[])
    .map((field) => ({ field, score: scores[field] }))
    .sort((left, right) => right.score - left.score);
  if (!ranked[0] || ranked[0].score === 0) return null;
  if (ranked[1] && ranked[1].score === ranked[0].score) return null;
  return ranked[0].field;
}

export function serviceFamily(field: JobField | null) {
  return field != null && SERVICE_FIELDS.includes(field);
}

/** Tech keeps the software/design checklist. Service work is café, shop, cleaning, or warehouse. */
const SERVICE_TITLE =
  /\b(cleaners?|barista|cashier|waiter|waitress|dishwasher|kitchen assistant|cook|chef|warehouse worker|picker|packer|courier|delivery driver|sales assistant|shop assistant|store clerk|housekeeper|janitor|siivooja|myyja|kassatyontekija|tarjoilija|kokki|tiskari|varastotyontekija|lahetti)\b/;
const TECH_TITLE = /\b(developer|programmer|engineer|data scientist|data analyst|designer|devops|sysadmin)\b/;

function plain(text: string) {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function cvProfile(text: string): CvProfile {
  const rows = sectionLines(text).filter((row) => row.key !== "contact");
  const work = plain(rows.filter((row) => row.key === "experience").map((row) => stripContactFields(row.body)).join("\n"));
  if (SERVICE_TITLE.test(work) && !TECH_TITLE.test(work)) return "service";
  text = rows.map((row) => stripContactFields(row.body)).join("\n");
  const scores = fieldScores(text);
  const service = scores.hospitality + scores.retail + scores.cleaning + scores.logistics;
  const lower = plain(text);
  const serviceTitle = SERVICE_TITLE.test(lower);
  const techTitle = TECH_TITLE.test(lower);
  // Job titles say more than skill words: a cleaner who studies software is still applying with a cleaner CV.
  if (serviceTitle && !techTitle && service >= scores.tech) return "service";
  if (scores.tech === 0 && service >= 1) return "service";
  if (service >= 2 && service > scores.tech) return "service";
  return "tech";
}

export function hasCertificates(text: string) {
  return countTerms(text, CERTIFICATE_TERMS) > 0;
}

export function hasLanguages(text: string) {
  return countTerms(text, LANGUAGE_TERMS) > 0;
}

export function hasAvailability(text: string) {
  return countTerms(text, AVAILABILITY_TERMS) > 0;
}

/**
 * 1 when the CV and the job are the same kind of work, low when they are not.
 * Unknown on either side leaves the caller on keyword overlap.
 */
export function fieldAlignment(experienceText: string, jobText: string) {
  const experienceField = dominantField(experienceText);
  const jobField = dominantField(jobText);
  if (!experienceField || !jobField) return null;
  if (experienceField === jobField) return 1;
  if (serviceFamily(experienceField) && serviceFamily(jobField)) return 0.55;
  return 0.1;
}

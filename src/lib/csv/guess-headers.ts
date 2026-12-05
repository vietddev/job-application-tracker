import { containsPhrase, normalizeLabel } from "@/lib/csv/normalize";

export const IMPORT_FIELDS = [
  "company",
  "role",
  "jobUrl",
  "dateApplied",
  "salary",
  "salaryMin",
  "salaryMax",
  "notes",
  "stage",
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];

export type ColumnMapping = {
  index: number;
  header: string;
  field: ImportField | "ignore";
};

export const FIELD_LABELS: Record<ImportField | "ignore", string> = {
  ignore: "Ignore this column",
  company: "Company",
  role: "Role",
  jobUrl: "Job link",
  dateApplied: "Date applied",
  salary: "Salary range",
  salaryMin: "Salary minimum",
  salaryMax: "Salary maximum",
  notes: "Notes",
  stage: "Stage",
};

const SYNONYMS: Record<ImportField, string[]> = {
  company: ["company name", "company", "employer", "organization", "organisation", "org"],
  role: ["job title", "position title", "role", "title", "position", "job"],
  jobUrl: [
    "job link",
    "job url",
    "job posting",
    "posting url",
    "posting link",
    "application link",
    "link",
    "url",
    "posting",
  ],
  dateApplied: ["date applied", "applied on", "application date", "applied date", "date", "applied"],
  salary: ["salary range", "compensation", "salary", "pay", "wage", "comp"],
  salaryMin: [
    "minimum salary",
    "salary minimum",
    "salary min",
    "min salary",
    "compensation min",
    "pay min",
  ],
  salaryMax: [
    "maximum salary",
    "salary maximum",
    "salary max",
    "max salary",
    "compensation max",
    "pay max",
  ],
  notes: ["notes", "note", "comments", "comment"],
  stage: ["application status", "stage", "status"],
};

function score(header: string, synonym: string) {
  const normalized = normalizeLabel(header);
  const phrase = normalizeLabel(synonym);
  if (!normalized || !phrase) return 0;
  // Exact matches tie with each other. A longer phrase still wins when the
  // header only contains the synonym, so "job link" beats "job".
  if (normalized === phrase) return 1000;
  if (containsPhrase(normalized, phrase)) return 100 + phrase.length;
  return 0;
}

function bestField(header: string): { field: ImportField | "ignore"; score: number } {
  let field: ImportField | "ignore" = "ignore";
  let best = 0;
  for (const candidate of IMPORT_FIELDS) {
    for (const synonym of SYNONYMS[candidate]) {
      const value = score(header, synonym);
      if (value > best) {
        best = value;
        field = candidate;
      }
    }
  }
  return { field, score: best };
}

/**
 * Guess which application field each header describes.
 * A header that matches nothing is ignored. When two columns want the same
 * field, the stronger match wins and the other is left for the user to assign.
 */
export function guessColumnMappings(headers: string[]): ColumnMapping[] {
  const ranked = headers.map((header, index) => ({
    index,
    header,
    ...bestField(header),
  }));
  const claimed = new Map<ImportField, number>();
  for (const column of ranked) {
    if (column.field === "ignore") continue;
    const previous = claimed.get(column.field);
    if (previous === undefined || column.score > ranked[previous].score) {
      claimed.set(column.field, column.index);
    }
  }
  return ranked.map((column) => ({
    index: column.index,
    header: column.header,
    field:
      column.field !== "ignore" && claimed.get(column.field) === column.index
        ? column.field
        : "ignore",
  }));
}

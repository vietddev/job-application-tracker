import type { ColumnMapping, ImportField } from "@/lib/csv/guess-headers";
import {
  findDuplicateFlags,
  type DuplicateFlag,
  type ExistingApplication,
} from "@/lib/csv/duplicates";
import { interpretDate } from "@/lib/csv/parse-date";
import { parseSalaryRange } from "@/lib/csv/parse-salary";
import { isStage, mapStage } from "@/lib/csv/map-stage";
import type { Stage } from "@/lib/types";
import { applicationSchema, zodMessage } from "@/lib/validators";

export type RowChoice = "import" | "update" | "skip";

export type ImportIssue = {
  field: "company" | "role" | "jobUrl" | "dateApplied" | "salary" | "notes";
  message: string;
};

export type EditableImportRow = {
  company: string;
  role: string;
  jobUrl: string;
  dateApplied: string;
  salary: string;
  notes: string;
  stage: Stage;
  stageNote: string | null;
  choice: RowChoice;
  choiceTouched: boolean;
};

export type AnalyzedImportRow = EditableImportRow & {
  issues: ImportIssue[];
  duplicate: DuplicateFlag | null;
};

export type PlannedImportRow = {
  index: number;
  action: RowChoice;
  existingId: string | null;
  company: string;
  role: string;
  jobUrl: string;
  dateApplied: string;
  salary: string;
  notes: string;
  stage: Stage;
};

const URL_PATTERN = /^https?:\/\/\S+$/i;

function firstCell(row: string[], mappings: ColumnMapping[], field: ImportField) {
  const mapping = mappings.find((item) => item.field === field);
  if (!mapping) return "";
  return (row[mapping.index] ?? "").trim();
}

function notesCell(row: string[], mappings: ColumnMapping[]) {
  return mappings
    .filter((mapping) => mapping.field === "notes")
    .map((mapping) => (row[mapping.index] ?? "").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function initialSalary(row: string[], mappings: ColumnMapping[]) {
  const min = firstCell(row, mappings, "salaryMin");
  const max = firstCell(row, mappings, "salaryMax");
  if (min || max) {
    if (min && max) return `${min} - ${max}`;
    if (min) return min;
    return `up to ${max}`;
  }
  return firstCell(row, mappings, "salary");
}

export function rowIssues(row: Pick<EditableImportRow, "company" | "role" | "jobUrl" | "dateApplied" | "salary" | "notes">): ImportIssue[] {
  const issues: ImportIssue[] = [];
  const company = row.company.trim();
  const role = row.role.trim();
  if (!company) issues.push({ field: "company", message: "Company is required" });
  else if (company.length > 120) issues.push({ field: "company", message: "Company is too long" });
  if (!role) issues.push({ field: "role", message: "Role is required" });
  else if (role.length > 120) issues.push({ field: "role", message: "Role is too long" });

  const link = row.jobUrl.trim();
  if (link && !URL_PATTERN.test(link)) {
    issues.push({ field: "jobUrl", message: "Link must start with http:// or https://" });
  } else if (link.length > 500) {
    issues.push({ field: "jobUrl", message: "Link is too long" });
  }

  if (interpretDate(row.dateApplied).unparseable) {
    issues.push({ field: "dateApplied", message: "Couldn't read this date" });
  }

  const salary = parseSalaryRange(row.salary);
  if (!salary.ok) {
    issues.push({ field: "salary", message: "Couldn't read this salary" });
  } else if (salary.min != null && salary.max != null && salary.max < salary.min) {
    issues.push({ field: "salary", message: "Salary max must be at least the minimum" });
  }

  if (row.notes.length > 5000) {
    issues.push({ field: "notes", message: "Notes are too long" });
  }
  return issues;
}

export function defaultChoice(
  issues: ImportIssue[],
  duplicate: DuplicateFlag | null,
  index: number,
): RowChoice {
  if (issues.length > 0) return "skip";
  if (!duplicate) return "import";
  if (duplicate.kind === "file" && (duplicate.canonicalIndex === index || duplicate.distinct)) return "import";
  return "skip";
}

export function analyzeImportRows(
  rows: EditableImportRow[],
  existing: ExistingApplication[],
): AnalyzedImportRow[] {
  const flags = findDuplicateFlags(rows, existing);
  return rows.map((row, index) => {
    const issues = rowIssues(row);
    const duplicate = flags[index] ?? null;
    let choice = row.choice;
    if (!row.choiceTouched) {
      choice = defaultChoice(issues, duplicate, index);
    } else if (choice === "update" && !duplicate) {
      choice = issues.length > 0 ? "skip" : "import";
    }
    return { ...row, issues, duplicate, choice };
  });
}

export function buildImportRows(
  matrix: string[][],
  mappings: ColumnMapping[],
  existing: ExistingApplication[],
): AnalyzedImportRow[] {
  const editable: EditableImportRow[] = matrix.map((row) => {
    const rawDate = firstCell(row, mappings, "dateApplied");
    const date = interpretDate(rawDate);
    const rawStage = firstCell(row, mappings, "stage");
    const stage = mapStage(rawStage);
    const stageNote =
      rawStage && !stage.recognized
        ? `“${rawStage}” isn’t a known stage, so this is set to Applied.`
        : null;
    return {
      company: firstCell(row, mappings, "company"),
      role: firstCell(row, mappings, "role"),
      jobUrl: firstCell(row, mappings, "jobUrl"),
      dateApplied: date.unparseable ? rawDate : (date.iso ?? ""),
      salary: initialSalary(row, mappings),
      notes: notesCell(row, mappings),
      stage: stage.stage,
      stageNote,
      choice: "import",
      choiceTouched: false,
    };
  });
  return analyzeImportRows(editable, existing);
}

export function resolveImportPlan(rows: AnalyzedImportRow[]):
  | { ok: true; rows: PlannedImportRow[]; imported: number; updated: number; skipped: number }
  | { ok: false; message: string } {
  const blocked = rows.flatMap((row, index) =>
    row.issues.length > 0 && row.choice !== "skip" ? [index + 1] : [],
  );
  if (blocked.length > 0) {
    const listed = blocked.slice(0, 8).join(", ");
    return {
      ok: false,
      message: `Fix or skip unreadable rows: ${listed}${blocked.length > 8 ? "…" : ""}.`,
    };
  }

  const drafts = rows.map((row) => ({
    company: row.company,
    role: row.role,
    jobUrl: row.jobUrl,
    dateApplied: row.dateApplied,
    salary: row.salary,
    notes: row.notes,
    stage: row.stage,
  }));
  const decision: RowChoice[] = rows.map((row) => row.choice);

  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index].choice !== "update") continue;
    const duplicate = rows[index].duplicate;
    if (!duplicate || (duplicate.kind === "existing" && !duplicate.existingId)) {
      return {
        ok: false,
        message: `Row ${index + 1} is set to update an application, but there's no match.`,
      };
    }
    if (duplicate.kind === "existing") continue;
    if (duplicate.canonicalIndex === index) {
      decision[index] = "import";
      continue;
    }
    const target = duplicate.canonicalIndex;
    const targetPersists =
      decision[target] === "import" ||
      (decision[target] === "update" && rows[target].duplicate?.kind === "existing");
    if (!targetPersists) {
      return {
        ok: false,
        message: `Row ${index + 1} would update row ${target + 1}, but that row is skipped. Import it, or skip this one.`,
      };
    }
    drafts[target] = { ...drafts[index] };
    decision[index] = "skip";
  }

  let imported = 0;
  let updated = 0;
  let skipped = 0;
  const planned = rows.map((row, index) => {
    const action = decision[index];
    if (action === "import") imported += 1;
    else if (action === "update") updated += 1;
    else skipped += 1;
    return {
      index,
      action,
      existingId: action === "update" ? (row.duplicate?.existingId ?? null) : null,
      ...drafts[index],
    };
  });

  return { ok: true, rows: planned, imported, updated, skipped };
}

export function toApplicationInput(
  row: {
    company: string;
    role: string;
    jobUrl: string;
    dateApplied: string;
    salary: string;
    notes: string;
    stage: string;
  },
) {
  const issues = rowIssues(row);
  if (issues.length > 0) return { ok: false as const, message: issues[0].message };

  const date = interpretDate(row.dateApplied);
  const salary = parseSalaryRange(row.salary);
  if (!salary.ok || (salary.min != null && salary.max != null && salary.max < salary.min)) {
    return { ok: false as const, message: issues[0]?.message ?? "Couldn't read this salary" };
  }

  const stage = isStage(row.stage) ? row.stage : mapStage(String(row.stage)).stage;
  const parsed = applicationSchema.safeParse({
    company: row.company,
    role: row.role,
    jobUrl: row.jobUrl,
    // No date in the file stays empty; the preview says so instead of stamping today.
    dateApplied: date.iso ?? null,
    salaryMin: salary.min,
    salaryMax: salary.max,
    salaryPeriod: salary.period,
    notes: row.notes,
    stage,
  });
  if (!parsed.success) return { ok: false as const, message: zodMessage(parsed.error) };
  return { ok: true as const, value: parsed.data };
}

import { periodSuffix, roundMoney, type SalaryPeriod } from "@/lib/salary";
import { STAGE_META } from "@/lib/stages";
import type { Stage } from "@/lib/types";

/** Headers the importer maps on its own. Created and Updated stay last and are ignored. */
export const EXPORT_HEADERS = [
  "Company",
  "Role",
  "Job link",
  "Date applied",
  "Salary range",
  "Stage",
  "Notes",
  "Estimated fit",
  "Created",
  "Updated",
] as const;

export type CsvApplication = {
  company: string;
  role: string;
  jobUrl: string | null;
  dateApplied: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: SalaryPeriod;
  notes: string;
  stage: Stage;
  matchScore?: number | null;
  createdAt: string;
  updatedAt: string;
};

const FORMULA_PREFIX = /^[=+\-@]/;
const MUST_QUOTE = /[",\r\n]/;

function formatExportAmount(value: number) {
  const rounded = roundMoney(value);
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0$/, "");
}

/** Salary text `parseSalaryRange` reads back into the same min, max, and period. */
export function formatExportSalary(
  min: number | null,
  max: number | null,
  period: SalaryPeriod = "YEAR",
) {
  const suffix = periodSuffix(period);
  if (min != null && max != null) return `${formatExportAmount(min)}-${formatExportAmount(max)}${suffix}`;
  if (min != null) return `${formatExportAmount(min)}${suffix}`;
  if (max != null) return `up to ${formatExportAmount(max)}${suffix}`;
  return "";
}

function guardFormula(value: string) {
  return FORMULA_PREFIX.test(value) ? `'${value}` : value;
}

function enclose(value: string) {
  if (!MUST_QUOTE.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function csvCell(value: string) {
  return enclose(guardFormula(value));
}

export function applicationToCsvRow(application: CsvApplication) {
  return [
    application.company,
    application.role,
    application.jobUrl ?? "",
    application.dateApplied ?? "",
    formatExportSalary(application.salaryMin, application.salaryMax, application.salaryPeriod),
    STAGE_META[application.stage].label,
    application.notes,
    application.matchScore == null ? "" : String(application.matchScore),
    application.createdAt,
    application.updatedAt,
  ];
}

/**
 * RFC 4180 CSV: comma delimiter, CRLF records, quotes doubled inside quoted fields.
 * A leading UTF-8 BOM lets Excel open Vietnamese and Finnish text.
 * Cells that start with =, +, -, or @ get a leading apostrophe so a spreadsheet
 * does not treat them as formulas.
 */
export function serializeApplicationsCsv(applications: CsvApplication[]) {
  const lines = [
    EXPORT_HEADERS.join(","),
    ...applications.map((application) => applicationToCsvRow(application).map(csvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function exportFilename(now: Date) {
  return `harbor-applications-${now.toISOString().slice(0, 10)}.csv`;
}

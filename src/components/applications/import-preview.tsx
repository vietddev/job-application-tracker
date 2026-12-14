"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ImportIssue, AnalyzedImportRow, RowChoice } from "@/lib/csv/rows";
import { formatDate, formatSalary } from "@/lib/format";
import { interpretDate } from "@/lib/csv/parse-date";
import { parseSalaryRange } from "@/lib/csv/parse-salary";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type Stage } from "@/lib/types";
import { cn } from "cn";

const selectClass =
  "h-8 w-full min-w-32 rounded-lg border border-input bg-card px-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

const choiceLabels: Record<RowChoice, string> = {
  skip: "Skip",
  update: "Update existing",
  import: "Import anyway",
};

export function ImportPreview({
  rows,
  onEdit,
  onSkipUnreadable,
  onSkipDuplicates,
}: {
  rows: AnalyzedImportRow[];
  onEdit: (index: number, patch: Partial<AnalyzedImportRow>, touchChoice?: boolean) => void;
  onSkipUnreadable: () => void;
  onSkipDuplicates: () => void;
}) {
  const unreadable = rows.filter((row) => row.issues.length > 0).length;
  const duplicates = rows.filter((row) => row.duplicate).length;
  const undated = rows.filter((row) => !row.dateApplied.trim()).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {rows.length} {rows.length === 1 ? "row" : "rows"}
          {unreadable > 0 ? ` · ${unreadable} unreadable` : ""}
          {duplicates > 0 ? ` · ${duplicates} ${duplicates === 1 ? "duplicate" : "duplicates"}` : ""}
          {undated > 0 ? ` · ${undated} without a date` : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {unreadable > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={onSkipUnreadable}>
              Skip unreadable
            </Button>
          )}
          {duplicates > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={onSkipDuplicates}>
              Skip duplicates
            </Button>
          )}
        </div>
      </div>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <PreviewRow key={index} row={row} index={index} onEdit={onEdit} />
        ))}
      </div>
    </div>
  );
}

function PreviewRow({
  row,
  index,
  onEdit,
}: {
  row: AnalyzedImportRow;
  index: number;
  onEdit: (index: number, patch: Partial<AnalyzedImportRow>, touchChoice?: boolean) => void;
}) {
  const date = interpretDate(row.dateApplied);
  const salary = parseSalaryRange(row.salary);
  const flagged = row.issues.length > 0 || row.duplicate !== null;

  return (
    <article
      className={cn(
        "rounded-xl bg-card p-3 ring-1 ring-foreground/10",
        row.issues.length > 0 && "ring-destructive/40",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-medium">Row {index + 1}</h3>
        {row.issues.length > 0 && (
          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
            Unreadable
          </span>
        )}
        {row.duplicate && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
            Duplicate
          </span>
        )}
        {!flagged && row.choice === "import" && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            Will import
          </span>
        )}
        {row.choice === "skip" && row.issues.length === 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            Skipped
          </span>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Company" htmlFor={`company-${index}`} error={messageFor(row.issues, "company")}>
          <Input
            id={`company-${index}`}
            value={row.company}
            aria-invalid={Boolean(messageFor(row.issues, "company"))}
            onChange={(event) => onEdit(index, { company: event.target.value })}
          />
        </Field>
        <Field label="Role" htmlFor={`role-${index}`} error={messageFor(row.issues, "role")}>
          <Input
            id={`role-${index}`}
            value={row.role}
            aria-invalid={Boolean(messageFor(row.issues, "role"))}
            onChange={(event) => onEdit(index, { role: event.target.value })}
          />
        </Field>
        <Field label="Stage" htmlFor={`stage-${index}`} hint={row.stageNote}>
          <select
            id={`stage-${index}`}
            className={selectClass}
            value={row.stage}
            onChange={(event) =>
              onEdit(index, { stage: event.target.value as Stage, stageNote: null })
            }
          >
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_META[stage].label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Date applied"
          htmlFor={`date-${index}`}
          error={messageFor(row.issues, "dateApplied")}
          hint={
            !row.dateApplied.trim()
              ? "No date in the file. It's saved without one."
              : date.iso && date.iso !== row.dateApplied.trim()
                ? formatDate(date.iso)
                : null
          }
        >
          <Input
            id={`date-${index}`}
            value={row.dateApplied}
            placeholder="YYYY-MM-DD"
            aria-invalid={Boolean(messageFor(row.issues, "dateApplied"))}
            onChange={(event) => onEdit(index, { dateApplied: event.target.value })}
          />
        </Field>
        <Field
          label="Salary"
          htmlFor={`salary-${index}`}
          error={messageFor(row.issues, "salary")}
          hint={
            salary.ok && row.salary.trim() && !messageFor(row.issues, "salary")
              ? formatSalary(salary.min, salary.max, salary.period)
              : null
          }
        >
          <Input
            id={`salary-${index}`}
            value={row.salary}
            placeholder="12.59/h or 80k-100k"
            aria-invalid={Boolean(messageFor(row.issues, "salary"))}
            onChange={(event) => onEdit(index, { salary: event.target.value })}
          />
        </Field>
        <Field label="Job link" htmlFor={`link-${index}`} error={messageFor(row.issues, "jobUrl")}>
          <Input
            id={`link-${index}`}
            value={row.jobUrl}
            placeholder="https://"
            aria-invalid={Boolean(messageFor(row.issues, "jobUrl"))}
            onChange={(event) => onEdit(index, { jobUrl: event.target.value })}
          />
        </Field>
        <Field label="Notes" htmlFor={`notes-${index}`} error={messageFor(row.issues, "notes")} className="sm:col-span-2">
          <Textarea
            id={`notes-${index}`}
            rows={2}
            value={row.notes}
            aria-invalid={Boolean(messageFor(row.issues, "notes"))}
            onChange={(event) => onEdit(index, { notes: event.target.value })}
          />
        </Field>
      </div>
      <div className="mt-3">
        {row.duplicate ? (
          <DuplicateChoices row={row} index={index} onEdit={onEdit} />
        ) : (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={row.choice === "skip"}
              onChange={(event) =>
                onEdit(index, { choice: event.target.checked ? "skip" : "import" }, true)
              }
            />
            Skip this row
          </label>
        )}
      </div>
    </article>
  );
}

function DuplicateChoices({
  row,
  index,
  onEdit,
}: {
  row: AnalyzedImportRow;
  index: number;
  onEdit: (index: number, patch: Partial<AnalyzedImportRow>, touchChoice?: boolean) => void;
}) {
  const duplicate = row.duplicate;
  if (!duplicate) return null;
  const help =
    duplicate.kind === "existing"
      ? "Company and role match a saved application. If several match, update changes the most recently edited one."
      : duplicate.canonicalIndex === index
        ? "This is the first copy in the file. Update existing keeps this row. Set later copies to Skip if you only want one."
        : duplicate.distinct
          ? `The link or notes differ from row ${duplicate.canonicalIndex + 1} (for example another location), so both are imported. Choose Skip if it's the same job.`
          : `Update existing replaces row ${duplicate.canonicalIndex + 1} with this one. Import anyway adds both.`;

  return (
    <fieldset className="rounded-lg bg-muted/60 px-3 py-2">
      <legend className="px-1 text-xs font-medium">
        {duplicate.kind === "existing"
          ? "Already in your tracker"
          : duplicate.canonicalIndex === index
            ? "Also appears later in this file"
            : `Same company and role as row ${duplicate.canonicalIndex + 1}`}
      </legend>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
        {(["skip", "update", "import"] as const).map((choice) => (
          <label key={choice} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={`choice-${index}`}
              className="size-4 accent-primary"
              checked={row.choice === choice}
              onChange={() => onEdit(index, { choice }, true)}
            />
            {choiceLabels[choice]}
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{help}</p>
    </fieldset>
  );
}

function messageFor(issues: ImportIssue[], field: ImportIssue["field"]) {
  return issues.find((issue) => issue.field === field)?.message ?? null;
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | null;
  hint?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

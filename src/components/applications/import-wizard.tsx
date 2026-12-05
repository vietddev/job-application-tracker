"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { ImportPreview } from "@/components/applications/import-preview";
import { Button, buttonVariants } from "@/components/ui/button";
import type { ExistingApplication } from "@/lib/csv/duplicates";
import {
  FIELD_LABELS,
  IMPORT_FIELDS,
  guessColumnMappings,
  type ColumnMapping,
  type ImportField,
} from "@/lib/csv/guess-headers";
import { parseCsv, type ParsedCsv } from "@/lib/csv/parse-csv";
import {
  analyzeImportRows,
  buildImportRows,
  resolveImportPlan,
  type AnalyzedImportRow,
} from "@/lib/csv/rows";
import { todayInputValue } from "@/lib/format";
import { cn } from "cn";

type Step = "upload" | "map" | "preview" | "done";

const steps: { id: Exclude<Step, "done">; label: string }[] = [
  { id: "upload", label: "Upload" },
  { id: "map", label: "Map columns" },
  { id: "preview", label: "Preview" },
];

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-card px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ImportWizard({ existing }: { existing: ExistingApplication[] }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [rows, setRows] = useState<AnalyzedImportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ imported: number; updated: number; skipped: number } | null>(
    null,
  );

  const plan = useMemo(() => resolveImportPlan(rows), [rows]);

  async function loadFile(file: File) {
    setError(null);
    if (file.size > 2_000_000) {
      setError("That file is larger than 2 MB.");
      return;
    }
    const text = await file.text();
    const parsed = parseCsv(text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setCsv(parsed.csv);
    setMappings(guessColumnMappings(parsed.csv.headers));
    setStep("map");
  }

  function assignField(index: number, field: ImportField | "ignore") {
    setMappings((current) =>
      current.map((mapping) => {
        if (mapping.index === index) return { ...mapping, field };
        if (field !== "ignore" && mapping.field === field) return { ...mapping, field: "ignore" };
        return mapping;
      }),
    );
    setError(null);
  }

  function continueToPreview() {
    if (!csv) return;
    const hasCompany = mappings.some((mapping) => mapping.field === "company");
    const hasRole = mappings.some((mapping) => mapping.field === "role");
    if (!hasCompany || !hasRole) {
      setError("Map one column to Company and one to Role. Those are the only required fields.");
      return;
    }
    setRows(buildImportRows(csv.rows, mappings, existing));
    setError(null);
    setStep("preview");
  }

  function editRow(index: number, patch: Partial<AnalyzedImportRow>, touchChoice = false) {
    setRows((current) =>
      analyzeImportRows(
        current.map((row, rowIndex) =>
          rowIndex === index
            ? { ...row, ...patch, choiceTouched: touchChoice || row.choiceTouched }
            : row,
        ),
        existing,
      ),
    );
  }

  async function submit() {
    const current = resolveImportPlan(rows);
    if (!current.ok || current.imported + current.updated === 0) return;
    setPending(true);
    setError(null);
    const today = todayInputValue();
    const response = await fetch("/api/applications/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rows: current.rows.map((row) => ({
          ...row,
          dateApplied: row.dateApplied.trim() || today,
        })),
      }),
    });
    const data = (await response.json().catch(() => null)) as
      | { error?: string; imported: number; updated: number; skipped: number }
      | { error?: string }
      | null;
    setPending(false);
    if (!response.ok || !data || !("imported" in data)) {
      setError(data && "error" in data && data.error ? data.error : "Couldn't import those rows.");
      return;
    }
    setResult({ imported: data.imported, updated: data.updated, skipped: data.skipped });
    setStep("done");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      {step !== "done" && (
        <ol className="flex flex-wrap gap-2">
          {steps.map((item, index) => {
            const active = item.id === step;
            const done = steps.findIndex((candidate) => candidate.id === step) > index;
            return (
              <li
                key={item.id}
                className={cn(
                  "rounded-full px-3 py-1 text-sm",
                  active
                    ? "bg-primary text-primary-foreground"
                    : done
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground",
                )}
                aria-current={active ? "step" : undefined}
              >
                {index + 1}. {item.label}
              </li>
            );
          })}
        </ol>
      )}

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {step === "upload" && (
        <label
          className={cn(
            "flex cursor-pointer flex-col items-center rounded-xl border border-dashed bg-card px-6 py-14 text-center",
            dragging ? "border-primary bg-primary/5" : "border-border",
          )}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files[0];
            if (file) void loadFile(file);
          }}
        >
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileSpreadsheet className="size-5" />
          </span>
          <span className="mt-4 font-heading text-2xl tracking-tight">Drop a CSV here</span>
          <span className="mt-2 max-w-md text-sm text-muted-foreground">
            Any spreadsheet export works. Harbor guesses columns such as company, title, status,
            and date, then lets you correct the mapping. Comma and semicolon files are both fine.
          </span>
          <span className={cn(buttonVariants(), "mt-5")}>Choose a file</span>
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void loadFile(file);
              event.target.value = "";
            }}
          />
        </label>
      )}

      {step === "map" && csv && (
        <section className="space-y-4">
          <div>
            <h2 className="font-heading text-2xl tracking-tight">Match the columns</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {csv.rows.length} {csv.rows.length === 1 ? "row" : "rows"} ·{" "}
              {delimiterName(csv.delimiter)} separated. Ignore anything that isn&apos;t an application
              field. Company and role have to be mapped.
            </p>
          </div>
          <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Column</th>
                  <th className="px-3 py-2 font-medium">Example</th>
                  <th className="px-3 py-2 font-medium">Maps to</th>
                </tr>
              </thead>
              <tbody>
                {mappings.map((mapping) => (
                  <tr key={mapping.index} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 font-medium">{mapping.header}</td>
                    <td className="max-w-xs truncate px-3 py-2 text-muted-foreground">
                      {sampleValues(csv, mapping.index) || "—"}
                    </td>
                    <td className="px-3 py-2">
                      <label className="sr-only" htmlFor={`map-${mapping.index}`}>
                        Map {mapping.header}
                      </label>
                      <select
                        id={`map-${mapping.index}`}
                        className={selectClass}
                        value={mapping.field}
                        onChange={(event) =>
                          assignField(mapping.index, event.target.value as ImportField | "ignore")
                        }
                      >
                        <option value="ignore">{FIELD_LABELS.ignore}</option>
                        {IMPORT_FIELDS.map((field) => (
                          <option key={field} value={field}>
                            {FIELD_LABELS[field]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setStep("upload")}>
              Back
            </Button>
            <Button type="button" onClick={continueToPreview}>
              Preview rows
            </Button>
          </div>
        </section>
      )}

      {step === "preview" && (
        <section className="space-y-4">
          <div>
            <h2 className="font-heading text-2xl tracking-tight">Check the rows</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Nothing is saved yet. Fix a cell, clear a date you can&apos;t read, or skip the row.
              Unknown stages become Applied. Duplicates match company and role, ignoring case and
              extra spaces.
            </p>
          </div>
          <ImportPreview
            rows={rows}
            onEdit={editRow}
            onSkipUnreadable={() =>
              setRows((current) =>
                analyzeImportRows(
                  current.map((row) =>
                    row.issues.length > 0 ? { ...row, choice: "skip", choiceTouched: true } : row,
                  ),
                  existing,
                ),
              )
            }
            onSkipDuplicates={() =>
              setRows((current) =>
                analyzeImportRows(
                  current.map((row) =>
                    row.duplicate ? { ...row, choice: "skip", choiceTouched: true } : row,
                  ),
                  existing,
                ),
              )
            }
          />
          <div className="sticky bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-3 shadow-lg ring-1 ring-foreground/10">
            <div className="text-sm">
              {plan.ok ? (
                <p>
                  <span className="font-medium">{plan.imported}</span> to import
                  <span className="text-muted-foreground"> · </span>
                  <span className="font-medium">{plan.updated}</span> to update
                  <span className="text-muted-foreground"> · </span>
                  <span className="font-medium">{plan.skipped}</span> to skip
                </p>
              ) : (
                <p className="text-destructive" role="alert">
                  {plan.message}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setStep("map")}>
                Back
              </Button>
              <Button
                type="button"
                disabled={pending || !plan.ok || plan.imported + plan.updated === 0}
                onClick={() => void submit()}
              >
                {pending ? "Importing…" : "Import"}
              </Button>
            </div>
          </div>
        </section>
      )}

      {step === "done" && result && (
        <section className="rounded-xl bg-card px-6 py-10 ring-1 ring-foreground/10">
          <h2 className="font-heading text-3xl tracking-tight">Import finished</h2>
          <dl className="mt-4 grid max-w-md grid-cols-3 gap-3">
            <Count label="Imported" value={result.imported} />
            <Count label="Updated" value={result.updated} />
            <Count label="Skipped" value={result.skipped} />
          </dl>
          <Link href="/applications" className={cn(buttonVariants(), "mt-6")}>
            View applications
          </Link>
        </section>
      )}
    </div>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl tracking-tight">{value}</dd>
    </div>
  );
}

function sampleValues(csv: ParsedCsv, index: number) {
  const values: string[] = [];
  for (const row of csv.rows) {
    const value = row[index]?.trim();
    if (!value) continue;
    values.push(value);
    if (values.length === 2) break;
  }
  return values.join(" · ");
}

function delimiterName(delimiter: string) {
  if (delimiter === ";") return "Semicolon";
  if (delimiter === "\t") return "Tab";
  if (delimiter === "|") return "Pipe";
  return "Comma";
}

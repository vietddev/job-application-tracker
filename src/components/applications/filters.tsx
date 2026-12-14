"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { applicationsHref, hasActiveFilters } from "@/lib/filters";
import { interpretSalaryFields } from "@/lib/salary";
import { EMPTY_FILTERS, STAGES, type Filters, type ViewMode } from "@/lib/types";
import { STAGE_META } from "@/lib/stages";
import { cn } from "cn";

const selectClass =
  "h-8 w-full cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed";

export function ApplicationFilters({
  filters,
  view,
}: {
  filters: Filters;
  view: ViewMode;
}) {
  const [salaryErrors, setSalaryErrors] = useState<{ salaryMin?: string; salaryMax?: string }>({});
  // Phones start collapsed; larger screens always show the panel (see the sm: classes below).
  const [open, setOpen] = useState(false);
  const activeCount = (Object.keys(EMPTY_FILTERS) as (keyof Filters)[]).filter(
    (key) => filters[key] !== EMPTY_FILTERS[key],
  ).length;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const next = interpretSalaryFields(
      String(data.get("salaryMin") ?? ""),
      String(data.get("salaryMax") ?? ""),
    );
    if (next.errors.salaryMin || next.errors.salaryMax) {
      event.preventDefault();
      setSalaryErrors(next.errors);
      return;
    }
    setSalaryErrors({});
  }

  return (
    <form method="get" action="/applications" onSubmit={onSubmit} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      {view === "table" && <input type="hidden" name="view" value="table" />}
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={open}
          aria-controls="filter-fields"
          onClick={() => setOpen((current) => !current)}
        >
          {open ? "Hide filters" : hasActiveFilters(filters) ? `Filters (${activeCount})` : "Filters"}
        </Button>
        <ViewToggle filters={filters} view={view} />
      </div>
      <div id="filter-fields" className={cn("mt-3 sm:mt-0 sm:block", open ? "block" : "hidden")}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="q">Company or role</Label>
          <Input id="q" name="q" defaultValue={filters.q} placeholder="Search Stripe, designer…" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="stage">Stage</Label>
          <select id="stage" name="stage" defaultValue={filters.stage} className={selectClass}>
            <option value="">All stages</option>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_META[stage].label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="from">Applied from</Label>
          <Input id="from" name="from" type="date" defaultValue={filters.from} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="to">Applied to</Label>
          <Input id="to" name="to" type="date" defaultValue={filters.to} />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3 lg:col-span-6">
          <div className="space-y-1.5">
            <Label htmlFor="salaryMin">Salary min</Label>
            <Input
              id="salaryMin"
              name="salaryMin"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              defaultValue={filters.salaryMin}
              placeholder="45k"
              aria-invalid={salaryErrors.salaryMin ? true : undefined}
              aria-describedby={salaryErrors.salaryMin ? "salaryMin-error" : undefined}
              onChange={() => setSalaryErrors((current) => ({ ...current, salaryMin: undefined }))}
            />
            {salaryErrors.salaryMin ? (
              <p id="salaryMin-error" className="text-sm text-destructive" role="alert">
                {salaryErrors.salaryMin}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="salaryMax">Salary max</Label>
            <Input
              id="salaryMax"
              name="salaryMax"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              defaultValue={filters.salaryMax}
              placeholder="Any"
              aria-invalid={salaryErrors.salaryMax ? true : undefined}
              aria-describedby={salaryErrors.salaryMax ? "salaryMax-error" : undefined}
              onChange={() => setSalaryErrors((current) => ({ ...current, salaryMax: undefined }))}
            />
            {salaryErrors.salaryMax ? (
              <p id="salaryMax-error" className="text-sm text-destructive" role="alert">
                {salaryErrors.salaryMax}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="salaryPeriod">Period</Label>
            <select
              id="salaryPeriod"
              name="salaryPeriod"
              defaultValue={filters.salaryPeriod}
              className={selectClass}
            >
              <option value="">Any</option>
              <option value="HOUR">Hour</option>
              <option value="MONTH">Month</option>
              <option value="YEAR">Year</option>
            </select>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm">
          Apply filters
        </Button>
        <Link
          href={applicationsHref(EMPTY_FILTERS, view)}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Clear
        </Link>
        <p className="text-xs text-muted-foreground">
          Salary keeps ranges that overlap. Roles with no salary stay hidden while a salary filter is set. Any
          compares yearly amounts (hour × 1,720, month × 12).
        </p>
      </div>
      </div>
      <div className="mt-4 hidden sm:block">
        <ViewToggle filters={filters} view={view} />
      </div>
    </form>
  );
}

const VIEW_LABELS = { board: "Board", table: "Table" } as const;

function ViewToggle({ filters, view }: { filters: Filters; view: ViewMode }) {
  return (
    <div className="inline-flex rounded-lg bg-muted p-1">
      {(["board", "table"] as const).map((option) => (
        <Link
          key={option}
          href={applicationsHref(filters, option)}
          className={cn(
            "cursor-pointer rounded-md px-3 py-1 text-sm font-medium",
            view === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
          )}
          aria-current={view === option ? "page" : undefined}
        >
          {VIEW_LABELS[option]}
        </Link>
      ))}
    </div>
  );
}

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { applicationsHref } from "@/lib/filters";
import { STAGES, type Filters, type ViewMode } from "@/lib/types";
import { STAGE_META } from "@/lib/stages";
import { cn } from "cn";

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function ApplicationFilters({
  filters,
  view,
}: {
  filters: Filters;
  view: ViewMode;
}) {
  return (
    <form method="get" action="/applications" className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      {view === "table" && <input type="hidden" name="view" value="table" />}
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
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-2">
          <div className="space-y-1.5">
            <Label htmlFor="salaryMin">Salary min</Label>
            <Input
              id="salaryMin"
              name="salaryMin"
              type="number"
              min={0}
              step={1000}
              inputMode="numeric"
              defaultValue={filters.salaryMin}
              placeholder="Any"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="salaryMax">Salary max</Label>
            <Input
              id="salaryMax"
              name="salaryMax"
              type="number"
              min={0}
              step={1000}
              inputMode="numeric"
              defaultValue={filters.salaryMax}
              placeholder="Any"
            />
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm">
          Apply filters
        </Button>
        <Link
          href={applicationsHref(
            { q: "", stage: "", from: "", to: "", salaryMin: "", salaryMax: "" },
            view,
          )}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Clear
        </Link>
        <p className="text-xs text-muted-foreground">
          Salary keeps ranges that overlap. Roles with no salary stay hidden while a salary filter is set.
        </p>
      </div>
      <div className="mt-4 inline-flex rounded-lg bg-muted p-1">
        {(["board", "table"] as const).map((option) => (
          <Link
            key={option}
            href={applicationsHref(filters, option)}
            className={cn(
              "rounded-md px-3 py-1 text-sm font-medium capitalize",
              view === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
            )}
            aria-current={view === option ? "page" : undefined}
          >
            {option}
          </Link>
        ))}
      </div>
    </form>
  );
}

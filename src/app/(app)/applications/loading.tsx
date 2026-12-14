"use client";

import { useSearchParams } from "next/navigation";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { hasActiveFilters, parseFilters, parseView } from "@/lib/filters";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type Stage } from "@/lib/types";
import { cn } from "cn";

const BOARD_CARDS: Record<Stage, number> = {
  WISHLIST: 2,
  APPLIED: 2,
  INTERVIEWING: 1,
  OFFER: 1,
  REJECTED: 1,
};

const TABLE_ROWS = ["a", "b", "c", "d", "e", "f"] as const;

export default function ApplicationsLoading() {
  const searchParams = useSearchParams();
  const params = Object.fromEntries(searchParams.entries());
  const view = parseView(params);
  const filtered = hasActiveFilters(parseFilters(params));

  return (
    <LoadingRegion label="Loading applications" className="space-y-4">
      <div>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-heading text-3xl tracking-tight">Applications</h1>
            <Skeleton className="mt-1 h-5 w-full max-w-lg" />
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={buttonVariants({ variant: "outline" })}>Import CSV</span>
            <span className={buttonVariants({ variant: "outline" })}>Export CSV</span>
            {filtered ? (
              <span className={buttonVariants({ variant: "outline" })}>Export all</span>
            ) : null}
            <span className={buttonVariants()}>New application</span>
          </div>
        </div>
        <div className="mb-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <div className="flex items-center justify-between gap-2 sm:hidden">
            <span className={buttonVariants({ variant: "outline", size: "sm" })}>Filters</span>
          </div>
          <div className="hidden sm:block">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <FilterField label="Company or role" className="sm:col-span-2" />
            <FilterField label="Stage" />
            <FilterField label="Applied from" />
            <FilterField label="Applied to" />
            <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3 lg:col-span-6">
              <FilterField label="Salary min" />
              <FilterField label="Salary max" />
              <FilterField label="Period" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={buttonVariants({ size: "sm" })}>Apply filters</span>
            <span className={buttonVariants({ variant: "outline", size: "sm" })}>Clear</span>
            <p className="text-xs text-muted-foreground">
              Salary keeps ranges that overlap. Roles with no salary stay hidden while a salary filter
              is set. Any compares yearly amounts (hour × 1,720, month × 12).
            </p>
          </div>
          </div>
          <div className="mt-4 hidden rounded-lg bg-muted p-1 sm:inline-flex">
            {(["board", "table"] as const).map((option) => (
              <span
                key={option}
                className={cn(
                  "rounded-md px-3 py-1 text-sm font-medium",
                  view === option ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                {option === "board" ? "Board" : "Table"}
              </span>
            ))}
          </div>
        </div>
        {view === "table" ? <TableSkeleton /> : <BoardSkeleton />}
      </div>
    </LoadingRegion>
  );
}

function FilterField({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="text-sm leading-none font-medium">{label}</div>
      <Skeleton className="h-8 w-full rounded-lg" />
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex snap-x gap-3 overflow-x-auto pb-4 xl:grid xl:grid-cols-5 xl:overflow-visible">
      {STAGES.map((stage) => (
        <BoardColumn key={stage} stage={stage} cards={BOARD_CARDS[stage]} />
      ))}
    </div>
  );
}

function BoardColumn({ stage, cards }: { stage: Stage; cards: number }) {
  const meta = STAGE_META[stage];
  return (
    <section
      className={cn(
        "flex w-64 shrink-0 snap-start flex-col rounded-xl p-2 ring-1 ring-foreground/10 xl:w-auto",
        meta.column,
      )}
    >
      <header className="flex items-center justify-between px-1.5 py-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span className={cn("size-2 rounded-full", meta.dot)} />
            {meta.label}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{meta.hint}</p>
        </div>
        <Skeleton className="h-5 w-7 rounded-full" />
      </header>
      <div className="flex min-h-40 flex-1 flex-col gap-2">
        {Array.from({ length: cards }, (_, index) => (
          <div key={index} className="rounded-lg bg-card p-3 shadow-sm ring-1 ring-foreground/10">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-8 rounded-full" />
            </div>
            <Skeleton className="mt-0.5 h-5 w-36" />
            <Skeleton className="mt-3 h-3 w-20" />
            <Skeleton className="mt-1 h-3 w-24" />
          </div>
        ))}
      </div>
    </section>
  );
}

function TableSkeleton() {
  return (
    <div className="rounded-xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Company</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Stage</TableHead>
            <TableHead>Match</TableHead>
            <TableHead>Applied</TableHead>
            <TableHead>Salary</TableHead>
            <TableHead className="hidden lg:table-cell">Notes</TableHead>
            <TableHead>Link</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {TABLE_ROWS.map((row) => (
            <TableRow key={row}>
              <TableCell>
                <Skeleton className="h-5 w-24" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-32" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-20 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-10 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-20" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-24" />
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <Skeleton className="h-5 w-40" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-12" />
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Skeleton className="h-7 w-12 rounded-lg" />
                  <Skeleton className="h-7 w-16 rounded-lg" />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MatchBadge } from "@/components/applications/match-badge";
import { formatDate, formatSalary } from "@/lib/format";
import { salarySortValue } from "@/lib/salary";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO } from "@/lib/types";
import { cn } from "cn";

type SortKey = "company" | "role" | "stage" | "match" | "dateApplied" | "salary";

export function TableView({
  applications,
  onEdit,
  onDelete,
}: {
  applications: ApplicationDTO[];
  onEdit: (application: ApplicationDTO) => void;
  onDelete: (application: ApplicationDTO) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("dateApplied");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => {
    const copy = [...applications];
    const sign = direction === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (sortKey === "match") {
        if (a.matchScore == null && b.matchScore == null) return 0;
        if (a.matchScore == null) return 1;
        if (b.matchScore == null) return -1;
        return (a.matchScore - b.matchScore) * sign;
      }
      return compare(a, b, sortKey) * sign;
    });
    return copy;
  }, [applications, sortKey, direction]);

  function toggle(key: SortKey) {
    if (sortKey === key) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setDirection(key === "dateApplied" || key === "salary" || key === "match" ? "desc" : "asc");
  }

  if (applications.length === 0) {
    return (
      <div className="rounded-xl bg-card px-6 py-16 text-center ring-1 ring-foreground/10">
        <p className="font-medium">No applications match these filters.</p>
        <p className="mt-1 text-sm text-muted-foreground">Clear a filter or add a new role.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-card ring-1 ring-foreground/10">
      <Table>
        <TableHeader>
          <TableRow>
            <SortHead label="Company" active={sortKey === "company"} direction={direction} onClick={() => toggle("company")} />
            <SortHead label="Role" active={sortKey === "role"} direction={direction} onClick={() => toggle("role")} />
            <SortHead label="Stage" active={sortKey === "stage"} direction={direction} onClick={() => toggle("stage")} />
            <SortHead label="Match" active={sortKey === "match"} direction={direction} onClick={() => toggle("match")} />
            <SortHead label="Applied" active={sortKey === "dateApplied"} direction={direction} onClick={() => toggle("dateApplied")} />
            <SortHead label="Salary" active={sortKey === "salary"} direction={direction} onClick={() => toggle("salary")} />
            <TableHead className="hidden lg:table-cell">Notes</TableHead>
            <TableHead>Link</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((application) => (
            <TableRow key={application.id}>
              <TableCell className="font-medium">{application.company}</TableCell>
              <TableCell>{application.role}</TableCell>
              <TableCell>
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STAGE_META[application.stage].badge)}>
                  {STAGE_META[application.stage].label}
                </span>
              </TableCell>
              <TableCell>
                {application.matchScore == null ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <MatchBadge score={application.matchScore} />
                )}
              </TableCell>
              <TableCell>{formatDate(application.dateApplied)}</TableCell>
              <TableCell>
                {formatSalary(application.salaryMin, application.salaryMax, application.salaryPeriod)}
              </TableCell>
              <TableCell className="hidden max-w-xs truncate lg:table-cell">
                {application.notes || <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell>
                {application.jobUrl ? (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    Open
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(application)}>
                    Edit
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(application)}>
                    Delete
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function SortHead({
  label,
  active,
  direction,
  onClick,
}: {
  label: string;
  active: boolean;
  direction: "asc" | "desc";
  onClick: () => void;
}) {
  const Icon = direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead>
      <button type="button" onClick={onClick} className="inline-flex cursor-pointer items-center gap-1">
        {label}
        {active && <Icon className="size-3.5" aria-hidden />}
        <span className="sr-only">{active ? `, sorted ${direction === "asc" ? "ascending" : "descending"}` : ", sortable"}</span>
      </button>
    </TableHead>
  );
}

function compare(a: ApplicationDTO, b: ApplicationDTO, key: SortKey) {
  if (key === "company" || key === "role") return a[key].localeCompare(b[key]);
  if (key === "dateApplied") return (a.dateApplied ?? "").localeCompare(b.dateApplied ?? "");
  if (key === "stage") return STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage);
  if (key === "match") return (a.matchScore ?? -1) - (b.matchScore ?? -1);
  return (
    salarySortValue(a.salaryMin, a.salaryMax, a.salaryPeriod) -
    salarySortValue(b.salaryMin, b.salaryMax, b.salaryPeriod)
  );
}

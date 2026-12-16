"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { beforeDate, daysBefore, matchesMove, MAX_BULK_MOVE, type BulkMove } from "@/lib/bulk-move";
import { formatDate, todayInputValue } from "@/lib/format";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";

const selectClass = "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring";

async function submitMove(move: BulkMove): Promise<BulkMove> {
  const response = await fetch("/api/applications/bulk-move", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(move),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.undo) {
    throw new Error(result?.error ?? "Couldn't confirm the move. Check the refreshed list.");
  }
  return result.undo;
}

export function BulkMoveDialog({ applications, filtered, stageFilter }: {
  applications: ApplicationDTO[];
  filtered: boolean;
  stageFilter: Stage | "";
}) {
  const router = useRouter();
  const [preview, setPreview] = useState<ApplicationDTO[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  async function apply(move: BulkMove, undoing = false) {
    setBusy(true);
    try {
      const undo = await submitMove(move);
      if (undoing) {
        toast.success("Applications restored to their previous stages.");
      } else {
        const count = move.changes.length;
        const label = STAGE_META[move.changes[0].to].label;
        toast.success(`Moved ${count} ${count === 1 ? "application" : "applications"} to ${label}`, {
          duration: 12_000,
          action: { label: "Undo", onClick: () => void apply(undo, true) },
        });
      }
    } catch (error) {
      toast.error(error instanceof Error && !(error instanceof TypeError)
        ? error.message : "Couldn't confirm the move. Check your connection and refresh.");
    } finally {
      setBusy(false);
      setPreview(null);
      startRefresh(() => router.refresh());
    }
  }

  return (
    <Dialog open={preview !== null} onOpenChange={(open) => {
      if (!busy && !refreshing) setPreview(open ? applications : null);
    }}>
      <DialogTrigger disabled={!applications.length || busy || refreshing} render={<Button type="button" variant="outline" />}>
        <ListChecks aria-hidden="true" />
        Bulk move
      </DialogTrigger>
      {preview && (
        <MovePreview
          applications={preview}
          filtered={filtered}
          initialStage={stageFilter || "APPLIED"}
          busy={busy}
          onCancel={() => setPreview(null)}
          onMove={(move) => void apply(move)}
        />
      )}
    </Dialog>
  );
}

function MovePreview({ applications, filtered, initialStage, busy, onCancel, onMove }: {
  applications: ApplicationDTO[];
  filtered: boolean;
  initialStage: Stage;
  busy: boolean;
  onCancel: () => void;
  onMove: (move: BulkMove) => void;
}) {
  const [today] = useState(() => todayInputValue());
  const [from, setFrom] = useState<Stage | "ALL">(initialStage);
  const [to, setTo] = useState<Stage>(initialStage === "REJECTED" ? "APPLIED" : "REJECTED");
  const [days, setDays] = useState("30");
  const [before, setBefore] = useState(() => beforeDate(30, today));
  const [excluded, setExcluded] = useState(new Set<string>());
  const valid = days !== "" && before !== "" && beforeDate(Number(days), today) === before;
  const matches = valid ? applications.filter((app) => matchesMove(app, from, to, before)) : [];
  const selected = matches.filter((app) => !excluded.has(app.id));
  const count = selected.length;
  const tooMany = count > MAX_BULK_MOVE;

  function setChecked(id: string, checked: boolean) {
    setExcluded((previous) => {
      const next = new Set(previous);
      if (checked) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <DialogContent className="flex max-h-[94dvh] flex-col overflow-y-auto sm:max-w-lg" showCloseButton={!busy}>
      <DialogHeader className="shrink-0 pr-6">
        <DialogTitle className="text-xl">Move applications by date</DialogTitle>
        <DialogDescription>
          {filtered ? "Only applications matching your current filters are shown. " : ""}
          Applications without an applied date stay where they are.
        </DialogDescription>
      </DialogHeader>

      <fieldset disabled={busy} className="grid min-w-0 shrink-0 grid-cols-2 gap-3">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="bulk-from">From stage</Label>
          <select id="bulk-from" value={from} className={selectClass} onChange={(event) => {
            const stage = event.target.value as Stage | "ALL";
            setFrom(stage);
            if (stage === to) setTo(stage === "REJECTED" ? "APPLIED" : "REJECTED");
          }}>
            <option value="ALL">All stages</option>
            {STAGES.map((stage) => <option key={stage} value={stage}>{STAGE_META[stage].label}</option>)}
          </select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="bulk-to">Move to</Label>
          <select id="bulk-to" value={to} className={selectClass} onChange={(event) => setTo(event.target.value as Stage)}>
            {STAGES.map((stage) => (
              <option key={stage} value={stage} disabled={stage === from}>{STAGE_META[stage].label}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="bulk-days">Older than (days)</Label>
          <Input id="bulk-days" type="number" min={0} step={1} value={days} onChange={(event) => {
            const value = event.target.value;
            setDays(value);
            setBefore(value === "" ? "" : beforeDate(Number(value), today));
          }} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="bulk-before">Applied before</Label>
          <Input id="bulk-before" type="date" max={today} value={before} className="px-2 text-sm" onChange={(event) => {
            setBefore(event.target.value);
            setDays(daysBefore(event.target.value, today));
          }} />
        </div>
      </fieldset>

      <div className={`flex min-h-24 min-w-0 flex-col overflow-hidden rounded-lg border ${matches.length ? "" : "shrink-0"}`}>
        <div className="flex shrink-0 items-center justify-between gap-2 bg-muted/50 px-3 py-2">
          <span className="text-sm font-medium tabular-nums" role="status">{count} of {matches.length} selected</span>
          {matches.length > 0 && (
            <button type="button" className="text-xs font-medium text-primary hover:underline" disabled={busy}
              onClick={() => setExcluded(count === matches.length ? new Set(matches.map((item) => item.id)) : new Set())}>
              {count === matches.length ? "Clear selection" : "Select all"}
            </button>
          )}
        </div>
        {!valid ? (
          <p role="alert" className="p-4 text-sm text-destructive">Enter a whole number of days or choose a date up to today.</p>
        ) : !matches.length ? (
          <p className="p-4 text-sm text-muted-foreground">No matching applications before {formatDate(before)}. Try another date or stage.</p>
        ) : (
          <ul aria-label="Matching applications" className="max-h-[min(32dvh,18rem)] divide-y overflow-y-auto overscroll-contain">
            {matches.map((app) => (
              <li key={app.id}>
                <label className="flex items-center gap-3 px-3 py-2 hover:bg-muted/40">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" disabled={busy}
                    checked={!excluded.has(app.id)} onChange={(event) => setChecked(app.id, event.target.checked)} />
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-medium">{app.company}</span>
                    <span className="block text-xs text-muted-foreground">{app.role}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    <span className="block">{STAGE_META[app.stage].label}</span>
                    {formatDate(app.dateApplied)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
      {tooMany && <p role="alert">Use filters to move up to {MAX_BULK_MOVE.toLocaleString("en")} applications at a time.</p>}
      <DialogFooter className="shrink-0">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button type="button" disabled={busy || count === 0 || tooMany} onClick={() => onMove({
          before,
          changes: selected.map(({ id, stage, updatedAt }) => ({ id, from: stage, to, updatedAt })),
        })}>
          {busy ? "Moving…" : `Move ${count} to ${STAGE_META[to].label}`}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

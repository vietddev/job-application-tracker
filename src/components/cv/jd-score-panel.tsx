"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { matchBadgeClass } from "@/lib/ats/score";
import { FIT_LABEL, MATCH_WEIGHTS, type MatchDetails } from "@/lib/cv/job-match";
import { readUploadJson } from "@/lib/cv/limits";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";

type CvChoice = { id: string; name: string };

type JdFix = { id: string; title: string; detail: string };

export type SavedJobCheck = {
  id: string;
  cvFileId: string;
  cvName: string;
  jobTitle: string | null;
  company: string | null;
  jobDescription: string;
  score: number;
  details: MatchDetails;
  fixes: JdFix[];
  createdAt: string;
};

type ScoreResponse = {
  error?: string;
  details?: MatchDetails;
  fixes?: JdFix[];
  role?: string;
  company?: string;
  check?: SavedJobCheck;
};

const BREAKDOWN: { key: keyof typeof MATCH_WEIGHTS; label: string }[] = [
  { key: "keywords", label: "Keyword match" },
  { key: "experience", label: "Experience relevance" },
  { key: "quality", label: "Overall CV quality" },
];

export function JdScorePanel({ cvs, checks }: { cvs: CvChoice[]; checks: SavedJobCheck[] }) {
  const router = useRouter();
  const [cvId, setCvId] = useState(cvs[0]?.id ?? "");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScoreResponse | null>(null);
  const [open, setOpen] = useState<SavedJobCheck | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (cvs.length === 0) return null;

  const selected = cvs.find((cv) => cv.id === cvId) ?? cvs[0];
  const cvItems = Object.fromEntries(cvs.map((cv) => [cv.id, cv.name]));

  async function score(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setPending(true);
    setError(null);
    const response = await fetch(`/api/cv/${selected.id}/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobDescription,
        role,
        company,
      }),
    });
    const data = await readUploadJson<ScoreResponse>(response);
    setPending(false);
    if (!response.ok || !data?.details) {
      setResult(null);
      setError(data?.error ?? "Couldn't score that job description.");
      return;
    }
    setResult(data);
    router.refresh();
  }

  async function remove(check: SavedJobCheck) {
    setBusyId(check.id);
    setError(null);
    const response = await fetch(`/api/job-checks/${check.id}`, { method: "DELETE" });
    setBusyId(null);
    if (response.status === 404) {
      setError("That saved check is no longer available.");
      router.refresh();
      return;
    }
    if (!response.ok) {
      setError("Couldn't delete that saved check.");
      return;
    }
    if (open?.id === check.id) setOpen(null);
    router.refresh();
  }

  async function rerun(check: SavedJobCheck) {
    setBusyId(check.id);
    setError(null);
    const response = await fetch(`/api/job-checks/${check.id}/rerun`, { method: "POST" });
    const data = await readUploadJson<{ check?: SavedJobCheck; error?: string }>(response);
    setBusyId(null);
    if (!response.ok || !data?.check) {
      setError(data?.error ?? "Couldn't re-run that saved check.");
      if (response.status === 404) router.refresh();
      return;
    }
    setOpen(data.check);
    router.refresh();
  }

  const details = result?.details ?? null;
  const heading = [result?.role, result?.company].filter(Boolean).join(" at ");

  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl tracking-tight">Score against a job description</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        Paste any posting. Harbor scores {cvs.length > 1 ? "the CV you pick" : selected?.name ?? "this CV"} with the
        same keyword check as an application and keeps the result under Saved job checks.
      </p>
      <form onSubmit={(event) => void score(event)} className="mt-4 grid gap-3">
        {cvs.length > 1 ? (
          <div>
            <Label htmlFor="jd-cv">CV</Label>
            <Select
              items={cvItems}
              value={selected?.id}
              onValueChange={(value) => {
                if (value) setCvId(value);
              }}
            >
              <SelectTrigger id="jd-cv" className="mt-1.5 w-full cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {cvs.map((cv) => (
                  <SelectItem key={cv.id} value={cv.id}>
                    {cv.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="jd-role">Job title</Label>
            <Input
              id="jd-role"
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="Optional"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="jd-company">Company</Label>
            <Input
              id="jd-company"
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              placeholder="Optional"
              className="mt-1.5"
            />
          </div>
        </div>
        <div>
          <Label htmlFor="jd-text">Job description</Label>
          <Textarea
            id="jd-text"
            rows={8}
            required
            value={jobDescription}
            onChange={(event) => setJobDescription(event.target.value)}
            placeholder="Paste the posting. Harbor uses it only to estimate fit."
            className="mt-1.5"
          />
        </div>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Scoring…" : "Score"}
          </Button>
        </div>
      </form>
      {error ? (
        <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {details ? (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
          <div className="flex items-end gap-3">
            <p className={cn("rounded-xl px-3 py-1 text-3xl font-semibold tabular-nums", matchBadgeClass(details.score))}>
              {details.score}
            </p>
            <div>
              <p className="text-sm font-medium capitalize">{FIT_LABEL}</p>
              <p className="text-xs text-muted-foreground">
                {heading || "This posting"}
                {selected ? ` · ${selected.name}` : ""}
              </p>
            </div>
          </div>
          <ul className="space-y-2">
            {BREAKDOWN.map((item) => (
              <li key={item.key}>
                <div className="flex justify-between text-xs">
                  <span>
                    {item.label}
                    <span className="text-muted-foreground"> · {MATCH_WEIGHTS[item.key]}%</span>
                  </span>
                  <span className="tabular-nums">{details.breakdown[item.key]}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${details.breakdown[item.key]}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <KeywordList title="Matched" keywords={details.matchedKeywords} empty="No keywords matched yet." tone="matched" />
          <KeywordList
            title="Missing"
            keywords={details.missingKeywords}
            highlighted={details.highlightedMissing}
            empty="No missing keywords."
            tone="missing"
          />
          <FixList fixes={result?.fixes ?? []} />
        </div>
      ) : null}
      <SavedChecks
        checks={checks}
        busyId={busyId}
        onOpen={setOpen}
        onDelete={(check) => void remove(check)}
        onRerun={(check) => void rerun(check)}
      />
      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          {open ? (
            <>
              <DialogHeader>
                <DialogTitle>{checkHeading(open)}</DialogTitle>
                <DialogDescription>
                  {open.cvName} · saved{" "}
                  {new Date(open.createdAt).toLocaleDateString("en", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </DialogDescription>
              </DialogHeader>
              <ScoreBody
                details={open.details}
                fixes={open.fixes}
                caption={`${checkHeading(open)} · ${open.cvName}`}
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" disabled={busyId === open.id} onClick={() => void rerun(open)}>
                  {busyId === open.id ? "Re-running…" : "Re-run"}
                </Button>
                <Button type="button" variant="destructive" disabled={busyId === open.id} onClick={() => void remove(open)}>
                  Delete
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function checkHeading(check: SavedJobCheck) {
  const title = check.jobTitle?.trim() || "Untitled role";
  return check.company?.trim() ? `${title} at ${check.company.trim()}` : title;
}

function SavedChecks({
  checks,
  busyId,
  onOpen,
  onDelete,
  onRerun,
}: {
  checks: SavedJobCheck[];
  busyId: string | null;
  onOpen: (check: SavedJobCheck) => void;
  onDelete: (check: SavedJobCheck) => void;
  onRerun: (check: SavedJobCheck) => void;
}) {
  return (
    <div className="mt-4 border-t border-border pt-4">
      <h3 className="font-heading text-lg tracking-tight">Saved job checks</h3>
      {checks.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">No saved job checks yet. Score a posting and it stays here.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {checks.map((check) => (
            <li key={check.id} className="flex flex-wrap items-center gap-2 py-2">
              <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" onClick={() => onOpen(check)}>
                <span className="text-sm font-medium">{checkHeading(check)}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {check.cvName} ·{" "}
                  {new Date(check.createdAt).toLocaleDateString("en", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </button>
              <span className={cn("rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums", matchBadgeClass(check.score))}>
                <span className="sr-only">Estimated fit </span>
                {check.score}
              </span>
              <Button type="button" variant="outline" size="sm" disabled={busyId === check.id} onClick={() => onRerun(check)}>
                Re-run
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={busyId === check.id} onClick={() => onDelete(check)}>
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScoreBody({
  details,
  fixes,
  caption,
}: {
  details: MatchDetails;
  fixes: JdFix[];
  caption: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <p className={cn("rounded-xl px-3 py-1 text-3xl font-semibold tabular-nums", matchBadgeClass(details.score))}>
          {details.score}
        </p>
        <div>
          <p className="text-sm font-medium capitalize">{FIT_LABEL}</p>
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>
      </div>
      <ul className="space-y-2">
        {BREAKDOWN.map((item) => (
          <li key={item.key}>
            <div className="flex justify-between text-xs">
              <span>
                {item.label}
                <span className="text-muted-foreground"> · {MATCH_WEIGHTS[item.key]}%</span>
              </span>
              <span className="tabular-nums">{details.breakdown[item.key]}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${details.breakdown[item.key]}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <KeywordList title="Matched" keywords={details.matchedKeywords} empty="No keywords matched yet." tone="matched" />
      <KeywordList
        title="Missing"
        keywords={details.missingKeywords}
        highlighted={details.highlightedMissing}
        empty="No missing keywords."
        tone="missing"
      />
      <FixList fixes={fixes} />
    </div>
  );
}

function FixList({ fixes }: { fixes: JdFix[] }) {
  return (
    <div>
      <h3 className="text-sm font-medium">Top fixes</h3>
      {fixes.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">Nothing obvious to add. The skills Harbor found are already in this CV.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {fixes.map((fix) => (
            <li key={fix.id} className="rounded-lg bg-muted/40 p-2.5 ring-1 ring-foreground/10">
              <p className="text-sm font-medium">{fix.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{fix.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function KeywordList({
  title,
  keywords,
  highlighted = [],
  empty,
  tone,
}: {
  title: string;
  keywords: string[];
  highlighted?: string[];
  empty: string;
  tone: "matched" | "missing";
}) {
  const important = new Set(highlighted.map((keyword) => keyword.toLowerCase()));
  return (
    <div>
      <h3 className="text-sm font-medium">{title}</h3>
      {keywords.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {keywords.map((keyword) => {
            const marked = tone === "missing" && important.has(keyword.toLowerCase());
            return (
              <li
                key={keyword}
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs",
                  tone === "matched" && "bg-primary/15 text-primary",
                  tone === "missing" && !marked && "bg-destructive/10 text-destructive",
                  marked && "bg-amber-500/20 font-semibold text-amber-950 ring-1 ring-amber-500/50 dark:text-amber-100",
                )}
              >
                {keyword}
                {marked ? <span className="sr-only">, important missing keyword</span> : null}
              </li>
            );
          })}
        </ul>
      )}
      {tone === "missing" && highlighted.length > 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Highlighted keywords are the ones this job description repeats most.
        </p>
      ) : null}
    </div>
  );
}

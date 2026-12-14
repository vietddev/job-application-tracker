"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CvTypeToggle } from "@/components/cv/cv-type-toggle";
import { JdScorePanel, type SavedJobCheck } from "@/components/cv/jd-score-panel";
import { REGULAR_CV_NOTE, type CvType } from "@/lib/cv/cv-type";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { matchBadgeClass } from "@/lib/ats/score";
import { OVERALL_WEIGHTS, type OverallDetails } from "@/lib/cv/overall";
import { SECTION_KEYS, SECTION_LABELS, type CvSections } from "@/lib/cv/sections";
import type { CvIssue } from "@/lib/cv/issues";
import type { CvFileDTO } from "@/lib/cv/files";
import { cn } from "cn";

function pageLabel(words: number, pages: number) {
  if (words < 250) return "under 1 page";
  return pages === 1 ? "about 1 page" : `about ${pages} pages`;
}

const BREAKDOWN: { key: keyof typeof OVERALL_WEIGHTS; label: string }[] = [
  { key: "readability", label: "ATS readability" },
  { key: "bullets", label: "Bullet quality" },
  { key: "completeness", label: "Section completeness" },
  { key: "length", label: "Length and clarity" },
];

export function CvDetail({ cv, checks }: { cv: CvFileDTO; checks: SavedJobCheck[] }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(cv.name);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const details = cv.overallDetails;
  const regular = cv.cvType === "REGULAR";

  async function changeType(next: CvType | null) {
    if (next === (cv.autoType ? null : cv.cvType)) return;
    setBusy(true);
    const response = await fetch(`/api/cv/${cv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cvType: next ?? "AUTO" }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      toast.error(data?.error ?? "Couldn't update that CV.");
      return;
    }
    toast.success(next == null ? "Using automatic CV type" : next === "REGULAR" ? "Marked as a regular CV" : "Marked as a tech CV");
    router.refresh();
  }

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const response = await fetch(`/api/cv/${cv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      toast.error(data?.error ?? "Couldn't rename that CV.");
      return;
    }
    setRenaming(false);
    toast.success("CV renamed");
    router.refresh();
  }

  async function remove() {
    setBusy(true);
    const response = await fetch(`/api/cv/${cv.id}`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) {
      toast.error("Couldn't delete that CV.");
      return;
    }
    toast.success("CV deleted");
    router.push("/cv");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/cv" className="text-sm text-muted-foreground hover:text-foreground">
            All CVs
          </Link>
          <h1 className="mt-1 font-heading text-3xl tracking-tight">{cv.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {cv.originalFilename} · uploaded{" "}
            {new Date(cv.createdAt).toLocaleDateString("en", { timeZone: "Europe/Helsinki", month: "short", day: "numeric", year: "numeric" })}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">The original file is not stored. This is the text Harbor read.</p>
          <div className="mt-3">
            <CvTypeToggle
              value={cv.autoType && cv.detectedType ? null : cv.cvType}
              allowAuto={cv.detectedType != null}
              autoLabel={`Auto (${cv.detectedType === "REGULAR" ? "Regular" : "Tech"})`}
              onChange={(next) => void changeType(next)}
              disabled={busy}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {regular ? "Regular · keyword coverage only" : "Tech · includes a CV quality check"}
              {" · "}Analysis v{cv.analysisVersion}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setName(cv.name);
              setRenaming(true);
            }}
          >
            Rename
          </Button>
          <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <div className="space-y-4">
          {regular ? null : <Issues issues={cv.issues} />}
          <WhatHarborRead text={cv.extractedText} sections={cv.sections} />
        </div>
        {regular ? <RegularNote /> : <OverallCheck details={details} score={cv.overallScore} />}
      </div>

      <JdScorePanel key={cv.cvType} cvs={[{ id: cv.id, name: cv.name, cvType: cv.cvType }]} checks={checks} />

      <AlertDialog open={renaming} onOpenChange={setRenaming}>
        <AlertDialogContent>
          <form onSubmit={rename}>
            <AlertDialogHeader>
              <AlertDialogTitle>Rename CV</AlertDialogTitle>
              <AlertDialogDescription>This only changes the name in your list.</AlertDialogDescription>
            </AlertDialogHeader>
            <Input className="my-3" value={name} onChange={(event) => setName(event.target.value)} aria-label="CV name" required />
            <AlertDialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this CV?</AlertDialogTitle>
            <AlertDialogDescription>
              {cv.name} and the text Harbor read will be removed. The original file was never stored.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}>
              {busy ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RegularNote() {
  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 lg:sticky lg:top-20">
      <h2 className="font-heading text-xl tracking-tight">Job ads, not an ATS</h2>
      <p className="mt-2 text-sm text-muted-foreground">{REGULAR_CV_NOTE}</p>
    </section>
  );
}

function Issues({ issues }: { issues: CvIssue[] }) {
  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl tracking-tight">ATS problems</h2>
      {issues.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Harbor did not find a scanned page, a multi-column layout, table text, odd characters, or a missing standard heading.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {issues.map((issue) => (
            <li key={issue.code} className="rounded-lg bg-destructive/10 px-3 py-2 text-sm">
              <p className="font-medium text-destructive">{issue.title}</p>
              <p className="mt-0.5 text-muted-foreground">{issue.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function WhatHarborRead({ text, sections }: { text: string; sections: CvSections }) {
  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <h2 className="font-heading text-xl tracking-tight">What Harbor read</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The extracted text, then each section. A section that was not found is called out.
      </p>
      <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm leading-relaxed">
        {text.trim() || "Harbor did not read any text from this file."}
      </pre>
      <div className="mt-4 space-y-3">
        {SECTION_KEYS.map((key) => {
          const section = sections[key];
          return (
            <div key={key}>
              <h3 className="text-sm font-medium">{SECTION_LABELS[key]}</h3>
              {section.found ? (
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{section.text || "Heading found, with no text under it."}</p>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">Harbor did not find {/^[AEIOU]/.test(SECTION_LABELS[key]) ? "an" : "a"} {SECTION_LABELS[key]} section.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function OverallCheck({ details, score }: { details: OverallDetails | null; score: number | null }) {
  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 lg:sticky lg:top-20">
      <h2 className="font-heading text-xl tracking-tight">Overall CV check</h2>
      <p className="mt-1 text-xs text-muted-foreground">An estimate of how readable this CV is. It is not an official ATS score.</p>
      {score == null || !details ? (
        <p className="mt-3 text-sm text-muted-foreground">Harbor has not stored a check for this CV.</p>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="flex items-end gap-3">
            <p className={cn("rounded-xl px-3 py-1 text-3xl font-semibold tabular-nums", matchBadgeClass(details.score))}>
              {details.score}
            </p>
            <div>
              <p className="text-sm font-medium">Estimated CV check</p>
              <p className="text-xs text-muted-foreground">
                {details.wordCount} words · {pageLabel(details.wordCount, details.pageEstimate)}
              </p>
            </div>
          </div>
          <ul className="space-y-2">
            {BREAKDOWN.map((item) => (
              <li key={item.key}>
                <div className="flex justify-between text-xs">
                  <span>
                    {item.label}
                    <span className="text-muted-foreground"> · {OVERALL_WEIGHTS[item.key]}%</span>
                  </span>
                  <span className="tabular-nums">{details.breakdown[item.key]}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${details.breakdown[item.key]}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <div>
            <h3 className="text-sm font-medium">Fixes, most important first</h3>
            {details.fixes.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">Nothing obvious to change.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {details.fixes.map((fix) => (
                  <li key={fix.id} className="rounded-lg bg-muted/40 p-2.5 ring-1 ring-foreground/10">
                    <p className="text-sm font-medium">{fix.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{fix.detail}</p>
                    {fix.bulletText ? <p className="mt-2 text-sm">{fix.bulletText}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

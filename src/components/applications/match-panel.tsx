"use client";

import { useState } from "react";
import Link from "next/link";
import { FIT_LABEL, WEIGHTS, matchBadgeClass, type MatchDetails, type MatchFix } from "@/lib/ats/score";
import { RewritePicker } from "@/components/resumes/rewrite-picker";
import { Button } from "@/components/ui/button";
import type { ApplicationDTO } from "@/lib/types";
import { cn } from "cn";

const BREAKDOWN: { key: keyof typeof WEIGHTS; label: string }[] = [
  { key: "keywords", label: "Keyword match" },
  { key: "experience", label: "Experience relevance" },
  { key: "bullets", label: "Bullet quality" },
  { key: "completeness", label: "Section completeness" },
  { key: "formatting", label: "Formatting" },
];

export function MatchPanel({
  application,
  details,
  checkedAt,
  note,
  pending,
  onCheck,
  onRewriteApplied,
}: {
  application: ApplicationDTO;
  details: MatchDetails | null;
  checkedAt: string | null;
  note: string | null;
  pending: boolean;
  onCheck: () => void;
  onRewriteApplied: (fix: MatchFix, text: string) => Promise<void>;
}) {
  return (
    <section className="rounded-xl bg-muted/40 p-3 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-lg tracking-tight">Estimated fit</h3>
          <p className="text-xs text-muted-foreground">An estimate for this resume and job description, not an official ATS score.</p>
        </div>
        <Button type="button" onClick={onCheck} disabled={pending}>
          {pending ? "Checking…" : "Check match"}
        </Button>
      </div>

      {note && <p className="mt-3 text-sm text-muted-foreground">{note}</p>}

      {!details || application.matchScore == null ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Save a job description and a resume, then check match. The score is stored on this application.
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="flex items-end gap-3">
            <p className={cn("rounded-xl px-3 py-1 text-3xl font-semibold tabular-nums", matchBadgeClass(details.score))}>
              {details.score}
            </p>
            <div>
              <p className="text-sm font-medium capitalize">{FIT_LABEL}</p>
              {checkedAt && (
                <p className="text-xs text-muted-foreground">
                  Checked {new Date(checkedAt).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </p>
              )}
            </div>
          </div>

          <ul className="space-y-2">
            {BREAKDOWN.map((item) => (
              <li key={item.key}>
                <div className="flex justify-between text-xs">
                  <span>
                    {item.label}
                    <span className="text-muted-foreground"> · {WEIGHTS[item.key]}%</span>
                  </span>
                  <span className="tabular-nums">{details.breakdown[item.key]}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-background">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${details.breakdown[item.key]}%` }} />
                </div>
              </li>
            ))}
          </ul>

          <KeywordList title="Matched" keywords={details.matchedKeywords} empty="No keywords matched yet." tone="matched" />
          <KeywordList title="Missing" keywords={details.missingKeywords} empty="No missing keywords." tone="missing" />

          <div>
            <h4 className="text-sm font-medium">Fixes</h4>
            {details.fixes.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">Nothing obvious to change.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {details.fixes.map((fix) => (
                  <FixRow
                    key={fix.id}
                    fix={fix}
                    applicationId={application.id}
                    resumeId={application.resumeId}
                    onRewriteApplied={onRewriteApplied}
                  />
                ))}
              </ul>
            )}
          </div>

          {application.resumeId && (
            <Link href={`/resumes/${application.resumeId}?application=${application.id}`} className="inline-flex text-sm text-primary hover:underline">
              Edit this resume with the missing keywords in mind
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function KeywordList({
  title,
  keywords,
  empty,
  tone,
}: {
  title: string;
  keywords: string[];
  empty: string;
  tone: "matched" | "missing";
}) {
  return (
    <div>
      <h4 className="text-sm font-medium">{title}</h4>
      {keywords.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {keywords.map((keyword) => (
            <li
              key={keyword}
              className={cn(
                "rounded-full px-2 py-0.5 text-xs",
                tone === "matched" ? "bg-primary/15 text-primary" : "bg-destructive/10 text-destructive",
              )}
            >
              {keyword}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FixRow({
  fix,
  applicationId,
  resumeId,
  onRewriteApplied,
}: {
  fix: MatchFix;
  applicationId: string;
  resumeId: string | null;
  onRewriteApplied: (fix: MatchFix, text: string) => Promise<void>;
}) {
  const [saved, setSaved] = useState(false);
  const canRewrite = fix.canRewrite && Boolean(fix.bulletText) && Boolean(resumeId);

  return (
    <li className="rounded-lg bg-card p-2.5 ring-1 ring-foreground/10">
      <p className="text-sm font-medium">{fix.title}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{fix.detail}</p>
      {canRewrite && fix.bulletText ? (
        <div className="mt-2">
          <RewritePicker
            bullet={fix.bulletText}
            applicationId={applicationId}
            keyword={fix.keyword}
            label="Rewrite"
            onUse={(text) => {
              void onRewriteApplied(fix, text).then(() => setSaved(true));
            }}
          />
          {saved && (
            <p className="mt-2 text-xs text-muted-foreground">Saved to the resume. Check match again to refresh the score.</p>
          )}
        </div>
      ) : null}
    </li>
  );
}

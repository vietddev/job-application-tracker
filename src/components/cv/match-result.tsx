import { matchBadgeClass } from "@/lib/ats/score";
import type { MatchDetails } from "@/lib/cv/job-match";
import type { JdFix } from "@/lib/cv/score-jd";
import { cn } from "cn";

const BREAKDOWN: { key: keyof MatchDetails["weights"]; label: string }[] = [
  { key: "keywords", label: "Keyword match" },
  { key: "experience", label: "Experience relevance" },
  { key: "quality", label: "Overall CV quality" },
];

function ReviewNotes({ details }: { details: MatchDetails }) {
  const notes = [
    ...(details.review ?? []),
    ...(details.evidence ?? []).filter((item) => item.note).map((item) => `${item.term} · ${item.note}`),
  ];
  if (!notes.length) return null;
  return (
    <div className="rounded-lg border border-border p-3 text-sm">
      <h3 className="font-medium">Check these against the posting</h3>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
        {notes.map((note) => <li key={note}>{note}</li>)}
      </ul>
    </div>
  );
}

function Evidence({ details }: { details: MatchDetails }) {
  if (details.version === 2) {
    return <p className="text-xs text-muted-foreground">Saved with an earlier scoring method. Re-run to see current evidence and weights.</p>;
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-medium">How Harbor matched this CV</summary>
      <p className="mt-2 text-xs text-muted-foreground">
        Required skills count three times as much as optional ones. Other skills count twice.
        Partial credit means the CV mentions a skill but leaves a qualification unclear or falls short.
      </p>
      <ul className="mt-2 divide-y divide-border">
        {details.evidence?.map((row) => (
          <li key={row.term} className="flex flex-wrap justify-between gap-1 py-1.5 text-xs">
            <span>{row.term} · {row.priority}</span>
            <span className="text-muted-foreground">
              {row.line ? `${row.section} · line ${row.line} · ${row.credit * 100}%` : "No supporting statement"}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Breakdown({ details, regular }: { details: MatchDetails; regular: boolean }) {
  const rows = BREAKDOWN.filter((item) => details.version === 2
    ? !regular || item.key === "keywords"
    : details.weights[item.key] > 0);
  return (
    <ul className="space-y-2">
      {rows.map((item) => (
        <li key={item.key}>
          <div className="flex justify-between text-xs">
            <span>
              {item.label}
              {details.version === 3 && <span className="text-muted-foreground"> · {details.weights[item.key]}%</span>}
            </span>
            <span className="tabular-nums">{details.breakdown[item.key]}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${details.breakdown[item.key]}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MatchResult({
  details,
  fixes,
  caption,
  regular,
}: {
  details: MatchDetails;
  fixes?: JdFix[];
  caption: string;
  regular: boolean;
}) {
  if (details.score == null) {
    return (
      <div role="status" className="space-y-3">
        <p className="text-sm font-medium">No fit estimate</p>
        <p className="text-sm text-muted-foreground">{details.reason}</p>
        <ReviewNotes details={details} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-3">
        <p className={cn("rounded-xl px-3 py-1 text-3xl font-semibold tabular-nums", matchBadgeClass(details.score))}>
          {details.score}
        </p>
        <div>
          <p className="text-sm font-medium">Estimated fit</p>
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>
      </div>
      <Breakdown details={details} regular={regular} />
      <KeywordList title="Matched" keywords={details.matchedKeywords} empty="No keywords matched yet." tone="matched" />
      <KeywordList
        title="Missing"
        keywords={details.missingKeywords}
        highlighted={details.highlightedMissing}
        empty="No missing keywords."
        tone="missing"
      />
      <ReviewNotes details={details} />
      <Evidence details={details} />
      {fixes && fixes.length > 0 && <FixList fixes={fixes} />}
    </div>
  );
}

function FixList({ fixes }: { fixes: JdFix[] }) {
  return (
    <div>
      <h3 className="text-sm font-medium">Top fixes</h3>
      <ul className="mt-2 space-y-2">
          {fixes.map((fix) => (
            <li key={fix.id} className="rounded-lg bg-muted/40 p-2.5 ring-1 ring-foreground/10">
              <p className="text-sm font-medium">{fix.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{fix.detail}</p>
            </li>
          ))}
      </ul>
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
          Highlights show up to three gaps, with required skills first.
        </p>
      ) : null}
    </div>
  );
}

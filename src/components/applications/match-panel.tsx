"use client";

import Link from "next/link";
import { FIT_LABEL, MATCH_WEIGHTS, type MatchDetails } from "@/lib/cv/job-match";
import { matchBadgeClass } from "@/lib/ats/score";
import type { CvSummary } from "@/lib/cv/files";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ApplicationDTO } from "@/lib/types";
import { cn } from "cn";

const BREAKDOWN: { key: keyof typeof MATCH_WEIGHTS; label: string }[] = [
  { key: "keywords", label: "Keyword match" },
  { key: "experience", label: "Experience relevance" },
  { key: "quality", label: "Overall CV quality" },
];

const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function MatchPanel({
  application,
  cvs,
  selectedCvId,
  onCvChange,
  onUpload,
  uploading,
  details,
  checkedAt,
  pending,
  onCheck,
}: {
  application: ApplicationDTO;
  cvs: CvSummary[];
  selectedCvId: string;
  onCvChange: (cvFileId: string) => void;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
  details: MatchDetails | null;
  checkedAt: string | null;
  pending: boolean;
  onCheck: () => void;
}) {
  const cvItems = {
    none: "No CV",
    ...Object.fromEntries(cvs.map((cv) => [cv.id, cv.name])),
  };
  const legacyScore = application.matchScore != null && !details;
  const regular = cvs.find((cv) => cv.id === selectedCvId)?.cvType === "REGULAR";
  const rows = regular ? BREAKDOWN.filter((item) => item.key !== "quality") : BREAKDOWN;

  return (
    <section className="rounded-xl bg-muted/40 p-3 ring-1 ring-foreground/10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-lg tracking-tight">Estimated fit</h3>
          <p className="text-xs text-muted-foreground">
            An estimate for this CV and job description, not an official ATS score.
          </p>
        </div>
        <Button type="button" onClick={onCheck} disabled={pending || uploading}>
          {pending ? "Checking…" : "Check match"}
        </Button>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label htmlFor="dialog-cv" className="text-sm font-medium">
            CV version
          </label>
          <Select
            items={cvItems}
            value={selectedCvId}
            onValueChange={(value) => {
              if (value) onCvChange(value);
            }}
          >
            <SelectTrigger id="dialog-cv" className="mt-1.5 w-full">
              <SelectValue placeholder="No CV" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No CV</SelectItem>
              {cvs.map((cv) => (
                <SelectItem key={cv.id} value={cv.id}>
                  {cv.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <UploadButton uploading={uploading} onUpload={onUpload} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Uploading from here adds a CV version and selects it. Harbor stores the text it reads, not the original file.
      </p>

      {legacyScore ? (
        <div className="mt-3">
          <p className={cn("inline-flex rounded-xl px-3 py-1 text-3xl font-semibold tabular-nums", matchBadgeClass(application.matchScore ?? 0))}>
            {application.matchScore}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            This estimate was saved before CV upload. Check match again to refresh the keyword breakdown. The number on the board stays until you do.
          </p>
        </div>
      ) : !details || application.matchScore == null ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Paste a job description, pick a CV, and check match. The score is stored on this application.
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
                  Checked{" "}
                  {new Date(checkedAt).toLocaleString("en", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              )}
            </div>
          </div>

          <ul className="space-y-2">
            {rows.map((item) => (
              <li key={item.key}>
                <div className="flex justify-between text-xs">
                  <span>
                    {item.label}
                    {regular ? null : <span className="text-muted-foreground"> · {MATCH_WEIGHTS[item.key]}%</span>}
                  </span>
                  <span className="tabular-nums">{details.breakdown[item.key]}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-background">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${details.breakdown[item.key]}%` }} />
                </div>
              </li>
            ))}
          </ul>

          <KeywordList title="Matched" keywords={details.matchedKeywords} highlighted={[]} empty="No keywords matched yet." tone="matched" />
          <KeywordList
            title="Missing"
            keywords={details.missingKeywords}
            highlighted={details.highlightedMissing}
            empty="No missing keywords."
            tone="missing"
          />

          {application.cvFileId && (
            <Link href={`/cv/${application.cvFileId}`} className="inline-flex text-sm text-primary hover:underline">
              See what Harbor read on this CV
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function UploadButton({ uploading, onUpload }: { uploading: boolean; onUpload: (file: File) => Promise<void> }) {
  return (
    <div>
      <p className="text-sm font-medium sm:sr-only">Upload</p>
      <label className={cn(buttonVariants({ variant: "outline" }), "mt-1.5 w-full cursor-pointer sm:w-auto", uploading && "pointer-events-none opacity-50")}>
        {uploading ? "Uploading…" : "Upload CV"}
        <input
          type="file"
          accept={ACCEPT}
          className="sr-only"
          disabled={uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void onUpload(file);
          }}
        />
      </label>
    </div>
  );
}

function KeywordList({
  title,
  keywords,
  highlighted,
  empty,
  tone,
}: {
  title: string;
  keywords: string[];
  highlighted: string[];
  empty: string;
  tone: "matched" | "missing";
}) {
  const important = new Set(highlighted.map((keyword) => keyword.toLowerCase()));
  return (
    <div>
      <h4 className="text-sm font-medium">{title}</h4>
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
                {marked && <span className="sr-only">, important missing keyword</span>}
              </li>
            );
          })}
        </ul>
      )}
      {tone === "missing" && highlighted.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">Highlighted keywords are the ones this job description repeats most.</p>
      )}
    </div>
  );
}

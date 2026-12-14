"use client";

import Link from "next/link";
import { MatchResult } from "@/components/cv/match-result";
import type { MatchDetails } from "@/lib/cv/job-match";
import { matchBadgeClass } from "@/lib/ats/score";
import type { CvSummary } from "@/lib/cv/files";
import { CvUpload } from "@/components/cv/cv-upload";
import type { CvType } from "@/lib/cv/cv-type";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ApplicationDTO } from "@/lib/types";
import { cn } from "cn";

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
  onUpload: (file: File, type: CvType | null) => Promise<boolean>;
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

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
        <div className="min-w-0">
          <label htmlFor="application-cv-upload" className="text-sm font-medium">Upload CV</label>
          <CvUpload compact uploading={uploading} onUpload={onUpload} />
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Choose a file to preview its type. Uploading adds a CV version and selects it.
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
      ) : !details ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Paste a job description, pick a CV, and check match. The score is stored on this application.
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <MatchResult
            details={details}
            regular={regular}
            caption={checkedAt ? "Checked " + new Date(checkedAt).toLocaleString("en", { timeZone: "Europe/Helsinki",
              month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
            }) : application.role}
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

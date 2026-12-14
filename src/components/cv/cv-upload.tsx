"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CvTypeToggle } from "@/components/cv/cv-type-toggle";
import { Button } from "@/components/ui/button";
import type { CvType } from "@/lib/cv/cv-type";
import { CV_TOO_LARGE_MESSAGE, cvFileTooLarge, cvUploadErrorMessage, readUploadJson } from "@/lib/cv/limits";

const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function CvUpload({
  uploading,
  onUpload,
  compact = false,
}: {
  uploading: boolean;
  onUpload: (file: File, type: CvType | null) => Promise<boolean>;
  compact?: boolean;
}) {
  const [warning, setWarning] = useState<string | null>(null);
  const [typeChoice, setTypeChoice] = useState<CvType | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [guess, setGuess] = useState<CvType | null>(null);
  const [detecting, setDetecting] = useState(false);

  /** Read the file first so the type picker can show Harbor's guess before anything is saved. */
  async function choose(file: File) {
    if (cvFileTooLarge(file.size)) {
      toast.error(CV_TOO_LARGE_MESSAGE);
      return;
    }
    setWarning(null);
    setPendingFile(file);
    setGuess(null);
    setDetecting(true);
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/cv/detect", { method: "POST", body }).catch(() => null);
    const data = response ? await readUploadJson<{ cvType?: CvType | null; warning?: string; error?: string }>(response) : null;
    setDetecting(false);
    if (response?.ok && data?.warning) {
      setWarning(data.warning);
      return;
    }
    if (!response?.ok || !data?.cvType) {
      setPendingFile(null);
      toast.error(cvUploadErrorMessage(response?.status ?? 0, data, "Couldn't read that file."));
      return;
    }
    setGuess(data.cvType);
  }


  function cancel() {
    setPendingFile(null);
    setWarning(null);
    setGuess(null);
    setTypeChoice(null);
  }

  async function upload(file: File) {
    if (await onUpload(file, typeChoice)) cancel();
  }

  return (
    <div className="min-w-0">
      {(!compact || pendingFile) && <div className="mt-3 flex flex-wrap items-center gap-3">
        <CvTypeToggle
          value={typeChoice}
          onChange={setTypeChoice}
          disabled={uploading || detecting}
          allowAuto
          autoLabel={guess ? `Auto (${guess === "REGULAR" ? "Regular" : "Tech"})` : "Auto-detect"}
        />
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {warning ?? (detecting
            ? "Reading the file…"
            : guess
              ? `Harbor thinks this is a ${guess === "REGULAR" ? "Regular" : "Tech"} CV. Pick the other type if that's wrong.`
              : typeChoice
                ? "This type is used for the next upload."
                : "Harbor guesses Tech or Regular from the file, and you can change it before checking.")}
        </p>
      </div>}
      {pendingFile && !detecting && (guess || warning) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2">
          <p className="min-w-0 basis-full truncate text-sm sm:flex-1">
            <span className="font-medium">{pendingFile.name}</span>
            <span className="text-muted-foreground">
              {" "}
              {typeChoice || guess ? `· checks as ${(typeChoice ?? guess) === "REGULAR" ? "Regular" : "Tech"}` : "· select a type to continue"}
            </span>
          </p>
          <Button type="button" size="sm" disabled={uploading || !(typeChoice || guess)} onClick={() => void upload(pendingFile)}>
            Upload and check
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={uploading}
            onClick={cancel}
          >
            Cancel
          </Button>
        </div>
      )}
      <input
        id={compact ? "application-cv-upload" : "cv-upload"}
        aria-label="Upload a CV"
        name="file"
        type="file"
        accept={ACCEPT}
        disabled={uploading || detecting}
        className="mt-3 block max-w-full w-full cursor-pointer text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground disabled:cursor-not-allowed"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void choose(file);
        }}
      />
      {uploading && <p className="mt-3 text-sm text-muted-foreground">Reading and checking…</p>}

    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CvTypeBadge, CvTypeToggle } from "@/components/cv/cv-type-toggle";
import { JdScorePanel, type SavedJobCheck } from "@/components/cv/jd-score-panel";
import type { CvType } from "@/lib/cv/cv-type";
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
import type { CvFileDTO, CvSummary } from "@/lib/cv/files";
import { CV_TOO_LARGE_MESSAGE, cvFileTooLarge, cvUploadErrorMessage, readUploadJson } from "@/lib/cv/limits";
import { cn } from "cn";

const ACCEPT = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function CvManager({ cvs, checks }: { cvs: CvSummary[]; checks: SavedJobCheck[] }) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [typeChoice, setTypeChoice] = useState<CvType | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [guess, setGuess] = useState<CvType | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [renaming, setRenaming] = useState<CvSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<CvSummary | null>(null);
  const [busy, setBusy] = useState(false);

  /** Read the file first so the type picker can show Harbor's guess before anything is saved. */
  async function choose(file: File) {
    if (cvFileTooLarge(file.size)) {
      toast.error(CV_TOO_LARGE_MESSAGE);
      return;
    }
    setPendingFile(file);
    setGuess(null);
    setDetecting(true);
    const body = new FormData();
    body.set("file", file);
    const response = await fetch("/api/cv/detect", { method: "POST", body }).catch(() => null);
    const data = response ? await readUploadJson<{ cvType?: CvType; error?: string }>(response) : null;
    setDetecting(false);
    if (!response?.ok || !data?.cvType) {
      setPendingFile(null);
      toast.error(cvUploadErrorMessage(response?.status ?? 0, data, "Couldn't read that file."));
      return;
    }
    setGuess(data.cvType);
  }

  async function upload(file: File) {
    setUploading(true);
    const body = new FormData();
    body.set("file", file);
    if (typeChoice) body.set("cvType", typeChoice);
    const response = await fetch("/api/cv", { method: "POST", body });
    const data = await readUploadJson<{ cv?: CvFileDTO; error?: string }>(response);
    setUploading(false);
    if (!response.ok || !data?.cv) {
      toast.error(cvUploadErrorMessage(response.status, data, "Couldn't read that file."));
      return;
    }
    setPendingFile(null);
    setGuess(null);
    toast.success("CV checked");
    router.push(`/cv/${data.cv.id}`);
    router.refresh();
  }

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    if (!renaming) return;
    setBusy(true);
    const response = await fetch(`/api/cv/${renaming.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renameValue }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      toast.error(data?.error ?? "Couldn't rename that CV.");
      return;
    }
    setRenaming(null);
    toast.success("CV renamed");
    router.refresh();
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    const response = await fetch(`/api/cv/${deleting.id}`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) {
      toast.error("Couldn't delete that CV.");
      return;
    }
    setDeleting(null);
    toast.success("CV deleted");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-3xl tracking-tight">CV</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Upload a PDF or DOCX you already have. Harbor reads the text, checks it, and keeps that text. The original
          file is not stored.
        </p>
      </div>

      <form className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <label htmlFor="cv-upload" className="text-sm font-medium">
          Upload a CV
        </label>
        <p className="mt-1 text-xs text-muted-foreground">PDF or DOCX, up to 4 MB. Harbor reads it and guesses the type first, then checks it when you press Upload and check.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <CvTypeToggle
            value={typeChoice}
            onChange={setTypeChoice}
            disabled={uploading || detecting}
            allowAuto
            autoLabel={guess ? `Auto (${guess === "REGULAR" ? "Regular" : "Tech"})` : "Auto-detect"}
          />
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {detecting
              ? "Reading the file…"
              : guess
                ? `Harbor thinks this is a ${guess === "REGULAR" ? "Regular" : "Tech"} CV. Pick the other type if that's wrong.`
                : typeChoice
                  ? "This type is used for the next upload."
                  : "Harbor guesses Tech or Regular from the file, and you can change it before checking."}
          </p>
        </div>
        {pendingFile && !detecting && guess && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted/60 px-3 py-2">
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="font-medium">{pendingFile.name}</span>
              <span className="text-muted-foreground">
                {" "}
                · checks as {(typeChoice ?? guess) === "REGULAR" ? "Regular" : "Tech"}
              </span>
            </p>
            <Button type="button" size="sm" disabled={uploading} onClick={() => void upload(pendingFile)}>
              Upload and check
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={uploading}
              onClick={() => {
                setPendingFile(null);
                setGuess(null);
              }}
            >
              Cancel
            </Button>
          </div>
        )}
        <input
          id="cv-upload"
          name="file"
          type="file"
          accept={ACCEPT}
          disabled={uploading || detecting}
          className="mt-3 block w-full cursor-pointer text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-foreground disabled:cursor-not-allowed"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void choose(file);
          }}
        />
        {uploading && <p className="mt-3 text-sm text-muted-foreground">Reading and checking…</p>}
      </form>

      <JdScorePanel
        cvs={cvs.map((cv) => ({ id: cv.id, name: cv.name, cvType: cv.cvType }))}
        checks={checks}
      />

      {cvs.length === 0 ? (
        <div className="rounded-xl bg-card px-6 py-16 text-center ring-1 ring-foreground/10">
          <p className="font-heading text-2xl tracking-tight">No CVs yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Upload the CV you send to employers. You can keep more than one version.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cvs.map((cv) => (
            <li key={cv.id} className="flex flex-col rounded-xl bg-card p-4 ring-1 ring-foreground/10">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/cv/${cv.id}`} className="font-heading text-xl tracking-tight hover:text-primary">
                    {cv.name}
                  </Link>
                  <div className="mt-1">
                    <CvTypeBadge cvType={cv.cvType} />
                  </div>
                </div>
                {cv.cvType === "TECH" && cv.overallScore != null && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums",
                      matchBadgeClass(cv.overallScore),
                    )}
                  >
                    <span className="sr-only">Estimated CV check </span>
                    {cv.overallScore}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{cv.originalFilename}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Uploaded{" "}
                {new Date(cv.createdAt).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}
              </p>
              <div className="mt-4 flex flex-wrap gap-1">
                <Link href={`/cv/${cv.id}`} className="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-muted">
                  Open
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRenaming(cv);
                    setRenameValue(cv.name);
                  }}
                >
                  Rename
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleting(cv)}>
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={renaming !== null} onOpenChange={(open) => !open && setRenaming(null)}>
        <AlertDialogContent>
          <form onSubmit={rename}>
            <AlertDialogHeader>
              <AlertDialogTitle>Rename CV</AlertDialogTitle>
              <AlertDialogDescription>This only changes the name in your list.</AlertDialogDescription>
            </AlertDialogHeader>
            <Input
              className="my-3"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              aria-label="CV name"
              required
            />
            <AlertDialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenaming(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this CV?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? `${deleting.name} and the text Harbor read will be removed. The original file was never stored.`
                : "This CV will be removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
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

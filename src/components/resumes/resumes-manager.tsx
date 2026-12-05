"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
import type { ResumeDTO } from "@/lib/resumes";

export function ResumesManager({ resumes }: { resumes: ResumeDTO[] }) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("Untitled resume");
  const [pending, setPending] = useState(false);
  const [renaming, setRenaming] = useState<ResumeDTO | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<ResumeDTO | null>(null);
  const [busy, setBusy] = useState(false);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    const response = await fetch("/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = (await response.json().catch(() => null)) as { resume?: { id: string }; error?: string } | null;
    setPending(false);
    if (!response.ok || !data?.resume) {
      toast.error(data?.error ?? "Couldn't create that resume.");
      return;
    }
    router.push(`/resumes/${data.resume.id}`);
    router.refresh();
  }

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    if (!renaming) return;
    setBusy(true);
    const response = await fetch(`/api/resumes/${renaming.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renameValue }),
    });
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!response.ok) {
      toast.error(data?.error ?? "Couldn't rename that resume.");
      return;
    }
    setRenaming(null);
    toast.success("Resume renamed");
    router.refresh();
  }

  async function duplicate(resume: ResumeDTO) {
    const response = await fetch(`/api/resumes/${resume.id}/duplicate`, { method: "POST" });
    if (!response.ok) {
      toast.error("Couldn't duplicate that resume.");
      return;
    }
    toast.success("Resume duplicated");
    router.refresh();
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    const response = await fetch(`/api/resumes/${deleting.id}`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) {
      toast.error("Couldn't delete that resume.");
      return;
    }
    setDeleting(null);
    toast.success("Resume deleted");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl tracking-tight">Resumes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Write a resume once, then match it against a job description.
          </p>
        </div>
        <Button type="button" onClick={() => setCreating((current) => !current)}>
          New resume
        </Button>
      </div>

      {creating && (
        <form onSubmit={create} className="flex flex-wrap items-end gap-2 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <div className="min-w-[16rem] flex-1">
            <label htmlFor="resume-name" className="text-sm font-medium">
              Name
            </label>
            <Input
              id="resume-name"
              className="mt-1.5"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create"}
          </Button>
        </form>
      )}

      {resumes.length === 0 ? (
        <div className="rounded-xl bg-card px-6 py-16 text-center ring-1 ring-foreground/10">
          <p className="font-heading text-2xl tracking-tight">No resumes yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Create one with contact details, experience, and skills. You can export a single-column PDF an ATS can read.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {resumes.map((resume) => (
            <li key={resume.id} className="flex flex-col rounded-xl bg-card p-4 ring-1 ring-foreground/10">
              <Link href={`/resumes/${resume.id}`} className="font-heading text-xl tracking-tight hover:text-primary">
                {resume.name}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                Updated {new Date(resume.updatedAt).toLocaleDateString("en", { month: "short", day: "numeric" })}
              </p>
              <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
                {resume.content.summary.trim() || resume.content.contact.fullName || "Empty resume"}
              </p>
              <div className="mt-4 flex flex-wrap gap-1">
                <Link href={`/resumes/${resume.id}`} className="rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-muted">
                  Edit
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRenaming(resume);
                    setRenameValue(resume.name);
                  }}
                >
                  Rename
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => void duplicate(resume)}>
                  Duplicate
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setDeleting(resume)}>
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
              <AlertDialogTitle>Rename resume</AlertDialogTitle>
              <AlertDialogDescription>This only changes the name in your list.</AlertDialogDescription>
            </AlertDialogHeader>
            <Input
              className="my-3"
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              aria-label="Resume name"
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
            <AlertDialogTitle>Delete this resume?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting ? `${deleting.name} will be removed from your account.` : "This resume will be removed."}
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

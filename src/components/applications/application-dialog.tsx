"use client";

import { useState } from "react";
import { toast } from "sonner";
import { MatchPanel } from "@/components/applications/match-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { todayInputValue } from "@/lib/format";
import { applyBulletText } from "@/lib/resume/content";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";
import type { MatchFix } from "@/lib/ats/score";
import type { ResumeSummary } from "@/lib/resumes";

type Draft = {
  company: string;
  role: string;
  jobUrl: string;
  dateApplied: string;
  salaryMin: string;
  salaryMax: string;
  notes: string;
  stage: Stage;
  jobDescription: string;
  resumeId: string;
};

const stageItems = Object.fromEntries(STAGES.map((stage) => [stage, STAGE_META[stage].label]));

function fromApplication(application: ApplicationDTO | null): Draft {
  if (!application) {
    return {
      company: "",
      role: "",
      jobUrl: "",
      dateApplied: todayInputValue(),
      salaryMin: "",
      salaryMax: "",
      notes: "",
      stage: "WISHLIST",
      jobDescription: "",
      resumeId: "none",
    };
  }
  return {
    company: application.company,
    role: application.role,
    jobUrl: application.jobUrl ?? "",
    dateApplied: application.dateApplied,
    salaryMin: application.salaryMin?.toString() ?? "",
    salaryMax: application.salaryMax?.toString() ?? "",
    notes: application.notes,
    stage: application.stage,
    jobDescription: application.jobDescription ?? "",
    resumeId: application.resumeId ?? "none",
  };
}

export function ApplicationDialog({
  open,
  formKey,
  application,
  resumes,
  onOpenChange,
  onSaved,
  onUpdated,
  onDelete,
}: {
  open: boolean;
  formKey: number;
  application: ApplicationDTO | null;
  resumes: ResumeSummary[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onUpdated: (application: ApplicationDTO) => void;
  onDelete: (application: ApplicationDTO) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(92vh,920px)] overflow-y-auto sm:max-w-3xl">
        <ApplicationForm
          key={formKey}
          application={application}
          resumes={resumes}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
          onUpdated={onUpdated}
          onDelete={onDelete}
        />
      </DialogContent>
    </Dialog>
  );
}

function ApplicationForm({
  application,
  resumes,
  onOpenChange,
  onSaved,
  onUpdated,
  onDelete,
}: {
  application: ApplicationDTO | null;
  resumes: ResumeSummary[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onUpdated: (application: ApplicationDTO) => void;
  onDelete: (application: ApplicationDTO) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => fromApplication(application));
  const [live, setLive] = useState(application);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [matching, setMatching] = useState(false);
  const resumeItems = {
    none: "No resume",
    ...Object.fromEntries(resumes.map((resume) => [resume.id, resume.name])),
  };

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function payload() {
    return {
      company: draft.company,
      role: draft.role,
      jobUrl: draft.jobUrl,
      dateApplied: draft.dateApplied,
      salaryMin: draft.salaryMin === "" ? null : Number(draft.salaryMin),
      salaryMax: draft.salaryMax === "" ? null : Number(draft.salaryMax),
      notes: draft.notes,
      stage: draft.stage,
      jobDescription: draft.jobDescription,
      resumeId: draft.resumeId === "none" ? null : draft.resumeId,
    };
  }

  async function persist() {
    const response = await fetch(application ? `/api/applications/${application.id}` : "/api/applications", {
      method: application ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload()),
    });
    const data = (await response.json().catch(() => null)) as {
      error?: string;
      application?: ApplicationDTO;
    } | null;
    if (!response.ok || !data?.application) {
      setError(data?.error ?? "Couldn't save that application.");
      return null;
    }
    setLive(data.application);
    onUpdated(data.application);
    return data.application;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const saved = await persist();
    setPending(false);
    if (!saved) return;
    onSaved();
    onOpenChange(false);
  }

  async function checkMatch() {
    if (!application) return;
    setMatching(true);
    setError(null);
    const saved = await persist();
    if (!saved) {
      setMatching(false);
      return;
    }
    const response = await fetch(`/api/applications/${saved.id}/match`, { method: "POST" });
    const data = (await response.json().catch(() => null)) as {
      error?: string;
      application?: ApplicationDTO;
      note?: string | null;
    } | null;
    setMatching(false);
    if (!response.ok || !data?.application) {
      setError(data?.error ?? "Couldn't check match.");
      return;
    }
    setLive(data.application);
    setNote(data.note ?? null);
    onUpdated(data.application);
  }

  async function applyRewrite(fix: MatchFix, text: string) {
    if (!live?.resumeId || !fix.target) return;
    const loaded = await fetch(`/api/resumes/${live.resumeId}`);
    const body = (await loaded.json().catch(() => null)) as {
      resume?: { content: Parameters<typeof applyBulletText>[0] };
      error?: string;
    } | null;
    if (!loaded.ok || !body?.resume) {
      toast.error(body?.error ?? "Couldn't update that resume.");
      return;
    }
    const content = applyBulletText(body.resume.content, fix.target, text);
    const saved = await fetch(`/api/resumes/${live.resumeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (!saved.ok) {
      toast.error("Couldn't update that resume.");
      return;
    }
    toast.success("Bullet updated on the resume");
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{application ? "Edit application" : "New application"}</DialogTitle>
        <DialogDescription>
          {application
            ? "Update the role, or change its stage here if you'd rather not drag the card."
            : "Add a role you're watching, applying to, or already talking with."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Company" htmlFor="company">
            <Input
              id="company"
              value={draft.company}
              onChange={(event) => update("company", event.target.value)}
              required
            />
          </Field>
          <Field label="Role" htmlFor="role">
            <Input
              id="role"
              value={draft.role}
              onChange={(event) => update("role", event.target.value)}
              required
            />
          </Field>
        </div>
        <Field label="Job link" htmlFor="jobUrl">
          <Input
            id="jobUrl"
            type="url"
            placeholder="https://"
            value={draft.jobUrl}
            onChange={(event) => update("jobUrl", event.target.value)}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Date applied" htmlFor="dateApplied">
            <Input
              id="dateApplied"
              type="date"
              value={draft.dateApplied}
              onChange={(event) => update("dateApplied", event.target.value)}
              required
            />
          </Field>
          <Field label="Salary min" htmlFor="dialog-salary-min">
            <Input
              id="dialog-salary-min"
              type="number"
              min={0}
              step={1000}
              value={draft.salaryMin}
              onChange={(event) => update("salaryMin", event.target.value)}
            />
          </Field>
          <Field label="Salary max" htmlFor="dialog-salary-max">
            <Input
              id="dialog-salary-max"
              type="number"
              min={0}
              step={1000}
              value={draft.salaryMax}
              onChange={(event) => update("salaryMax", event.target.value)}
            />
          </Field>
        </div>
        <Field label="Stage" htmlFor="dialog-stage">
          <Select
            items={stageItems}
            value={draft.stage}
            onValueChange={(value) => {
              if (value) update("stage", value as Stage);
            }}
          >
            <SelectTrigger id="dialog-stage" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STAGES.map((stage) => (
                <SelectItem key={stage} value={stage}>
                  {STAGE_META[stage].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Notes" htmlFor="notes">
          <Textarea
            id="notes"
            rows={3}
            value={draft.notes}
            onChange={(event) => update("notes", event.target.value)}
            placeholder="Recruiter name, interview loop, follow-up date…"
          />
        </Field>
        <Field label="Job description" htmlFor="jobDescription">
          <Textarea
            id="jobDescription"
            rows={6}
            value={draft.jobDescription}
            onChange={(event) => update("jobDescription", event.target.value)}
            placeholder="Paste the posting. Harbor uses it only to estimate fit."
          />
        </Field>
        <Field label="Resume" htmlFor="dialog-resume">
          <Select
            items={resumeItems}
            value={draft.resumeId}
            onValueChange={(value) => {
              if (value) update("resumeId", value);
            }}
          >
            <SelectTrigger id="dialog-resume" className="w-full">
              <SelectValue placeholder="No resume" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No resume</SelectItem>
              {resumes.map((resume) => (
                <SelectItem key={resume.id} value={resume.id}>
                  {resume.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {live ? (
          <MatchPanel
            application={live}
            details={live.matchDetails}
            checkedAt={live.matchCheckedAt}
            note={note}
            pending={matching}
            onCheck={() => void checkMatch()}
            onRewriteApplied={applyRewrite}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Save the application first, then you can score it against a resume.
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <DialogFooter className="sm:justify-between">
          {application ? (
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                onOpenChange(false);
                onDelete(application);
              }}
            >
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </form>
    </>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

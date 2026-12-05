"use client";

import { useState } from "react";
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
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";

type Draft = {
  company: string;
  role: string;
  jobUrl: string;
  dateApplied: string;
  salaryMin: string;
  salaryMax: string;
  notes: string;
  stage: Stage;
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
  };
}

export function ApplicationDialog({
  open,
  formKey,
  application,
  onOpenChange,
  onSaved,
  onDelete,
}: {
  open: boolean;
  formKey: number;
  application: ApplicationDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onDelete: (application: ApplicationDTO) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <ApplicationForm
          key={formKey}
          application={application}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
          onDelete={onDelete}
        />
      </DialogContent>
    </Dialog>
  );
}

function ApplicationForm({
  application,
  onOpenChange,
  onSaved,
  onDelete,
}: {
  application: ApplicationDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onDelete: (application: ApplicationDTO) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => fromApplication(application));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const payload = {
      company: draft.company,
      role: draft.role,
      jobUrl: draft.jobUrl,
      dateApplied: draft.dateApplied,
      salaryMin: draft.salaryMin === "" ? null : Number(draft.salaryMin),
      salaryMax: draft.salaryMax === "" ? null : Number(draft.salaryMax),
      notes: draft.notes,
      stage: draft.stage,
    };
    const response = await fetch(
      application ? `/api/applications/${application.id}` : "/api/applications",
      {
        method: application ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(data?.error ?? "Couldn't save that application.");
      return;
    }
    onSaved();
    onOpenChange(false);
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
            rows={4}
            value={draft.notes}
            onChange={(event) => update("notes", event.target.value)}
            placeholder="Recruiter name, interview loop, follow-up date…"
          />
        </Field>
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

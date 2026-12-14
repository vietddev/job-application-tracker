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
import { formatSalary, todayInputValue } from "@/lib/format";
import { CV_TOO_LARGE_MESSAGE, cvFileTooLarge, cvUploadErrorMessage, readUploadJson } from "@/lib/cv/limits";
import {
  SALARY_PERIOD_MESSAGE,
  formatMoneyInput,
  interpretSalaryFields,
  type SalaryPeriod,
} from "@/lib/salary";
import { STAGE_META } from "@/lib/stages";
import { STAGES, type ApplicationDTO, type Stage } from "@/lib/types";
import type { CvType } from "@/lib/cv/cv-type";
import type { CvFileDTO, CvSummary } from "@/lib/cv/files";

type Draft = {
  company: string;
  role: string;
  jobUrl: string;
  dateApplied: string;
  salaryMin: string;
  salaryMax: string;
  salaryPeriod: SalaryPeriod;
  notes: string;
  stage: Stage;
  jobDescription: string;
  cvFileId: string;
};

const stageItems = Object.fromEntries(STAGES.map((stage) => [stage, STAGE_META[stage].label]));
const periodItems: Record<SalaryPeriod, string> = {
  YEAR: "Year",
  MONTH: "Month",
  HOUR: "Hour",
};
const periodOrder: SalaryPeriod[] = ["YEAR", "MONTH", "HOUR"];

function fromApplication(application: ApplicationDTO | null): Draft {
  if (!application) {
    return {
      company: "",
      role: "",
      jobUrl: "",
      // New items start on Wishlist, which has no application date yet.
      dateApplied: "",
      salaryMin: "",
      salaryMax: "",
      salaryPeriod: "YEAR",
      notes: "",
      stage: "WISHLIST",
      jobDescription: "",
      cvFileId: "none",
    };
  }
  return {
    company: application.company,
    role: application.role,
    jobUrl: application.jobUrl ?? "",
    dateApplied: application.dateApplied ?? "",
    salaryMin: application.salaryMin == null ? "" : formatMoneyInput(application.salaryMin),
    salaryMax: application.salaryMax == null ? "" : formatMoneyInput(application.salaryMax),
    salaryPeriod: application.salaryPeriod,
    notes: application.notes,
    stage: application.stage,
    jobDescription: application.jobDescription ?? "",
    cvFileId: application.cvFileId ?? "none",
  };
}

export function ApplicationDialog({
  open,
  formKey,
  application,
  cvs,
  onOpenChange,
  onSaved,
  onUpdated,
  onDelete,
}: {
  open: boolean;
  formKey: number;
  application: ApplicationDTO | null;
  cvs: CvSummary[];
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
          cvs={cvs}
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
  cvs,
  onOpenChange,
  onSaved,
  onUpdated,
  onDelete,
}: {
  application: ApplicationDTO | null;
  cvs: CvSummary[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
  onUpdated: (application: ApplicationDTO) => void;
  onDelete: (application: ApplicationDTO) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => fromApplication(application));
  const [autoDated, setAutoDated] = useState(false);
  const [live, setLive] = useState(application);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [matching, setMatching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cvOptions, setCvOptions] = useState(cvs);
  const [attempted, setAttempted] = useState(false);
  const [touched, setTouched] = useState({ salaryMin: false, salaryMax: false });
  const salary = interpretSalaryFields(draft.salaryMin, draft.salaryMax);
  const showMinError = attempted || touched.salaryMin;
  const showMaxError =
    attempted || touched.salaryMax || touched.salaryMin || salary.errors.salaryMax === SALARY_PERIOD_MESSAGE;
  const minError = showMinError ? salary.errors.salaryMin : undefined;
  const maxError = showMaxError ? salary.errors.salaryMax : undefined;
  const salaryPreview =
    !salary.errors.salaryMin && !salary.errors.salaryMax && (salary.min != null || salary.max != null)
      ? formatSalary(salary.min, salary.max, draft.salaryPeriod)
      : null;
  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  /** "12.59€/h" works like in the importer: the number stays, the period picker follows. */
  function updateSalary(key: "salaryMin" | "salaryMax", value: string) {
    setDraft((current) => {
      const updated = { ...current, [key]: value };
      const { period } = interpretSalaryFields(updated.salaryMin, updated.salaryMax);
      return { ...updated, salaryPeriod: period ?? current.salaryPeriod };
    });
  }

  function updateStage(stage: Stage) {
    const stamp = draft.stage === "WISHLIST" && stage !== "WISHLIST" && !draft.dateApplied;
    const clear = autoDated && stage === "WISHLIST";
    setAutoDated(stamp || (autoDated && !clear));
    setDraft({ ...draft, stage, dateApplied: stamp ? todayInputValue() : clear ? "" : draft.dateApplied });
  }

  function payload() {
    return {
      company: draft.company,
      role: draft.role,
      jobUrl: draft.jobUrl,
      dateApplied: draft.dateApplied.trim() === "" ? null : draft.dateApplied,
      salaryMin: draft.salaryMin.trim() === "" ? null : draft.salaryMin.trim(),
      salaryMax: draft.salaryMax.trim() === "" ? null : draft.salaryMax.trim(),
      salaryPeriod: draft.salaryPeriod,
      notes: draft.notes,
      stage: draft.stage,
      jobDescription: draft.jobDescription,
      cvFileId: draft.cvFileId === "none" ? null : draft.cvFileId,
    };
  }

  function salaryInvalid() {
    setAttempted(true);
    const current = interpretSalaryFields(draft.salaryMin, draft.salaryMax);
    return Boolean(current.errors.salaryMin || current.errors.salaryMax);
  }

  async function persist() {
    if (salaryInvalid()) return null;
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
    setError(null);
    if (salaryInvalid()) return;
    setPending(true);
    const saved = await persist();
    setPending(false);
    if (!saved) return;
    onSaved();
    onOpenChange(false);
  }

  const matchCurrent = live && (live.cvFileId ?? "none") === draft.cvFileId &&
    (live.jobDescription ?? "") === draft.jobDescription.trim() && live.role === draft.role.trim();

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
    } | null;
    setMatching(false);
    if (!response.ok || !data?.application) {
      setError(data?.error ?? "Couldn't check match.");
      return;
    }
    setLive(data.application);
    onUpdated(data.application);
  }

  async function uploadCv(file: File, cvType: CvType | null) {
    if (!live) return false;
    if (cvFileTooLarge(file.size)) {
      setError(CV_TOO_LARGE_MESSAGE);
      return false;
    }
    setUploading(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("applicationId", live.id);
    if (cvType) body.set("cvType", cvType);
    const response = await fetch("/api/cv", { method: "POST", body }).catch(() => null);
    const data = response ? await readUploadJson<{
      error?: string;
      cv?: CvFileDTO;
      application?: ApplicationDTO | null;
    }>(response) : null;
    setUploading(false);
    if (!response?.ok || !data?.cv) {
      setError(cvUploadErrorMessage(response?.status ?? 0, data, "Couldn't read that file."));
      return false;
    }
    setCvOptions((current) => [data.cv!, ...current.filter((item) => item.id !== data.cv!.id)]);
    update("cvFileId", data.cv.id);
    if (data.application) {
      setLive(data.application);
      onUpdated(data.application);
    }
    toast.success("CV uploaded. The original file is not stored.");
    return true;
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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date applied" htmlFor="dateApplied">
            <Input
              id="dateApplied"
              type="date"
              value={draft.dateApplied}
              onChange={(event) => {
                setAutoDated(false);
                update("dateApplied", event.target.value);
              }}
              aria-describedby="dateApplied-hint"
            />
            <p id="dateApplied-hint" className="text-xs text-muted-foreground">
              {draft.stage === "WISHLIST" ? "Leave empty until you apply." : "Optional."}
            </p>
          </Field>
          <Field label="Salary min" htmlFor="dialog-salary-min" error={minError}>
            <Input
              id="dialog-salary-min"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="12.59"
              aria-invalid={minError ? true : undefined}
              aria-describedby={minError ? "dialog-salary-min-error" : undefined}
              value={draft.salaryMin}
              onChange={(event) => updateSalary("salaryMin", event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, salaryMin: true }))}
            />
          </Field>
          <Field label="Salary max" htmlFor="dialog-salary-max" error={maxError}>
            <Input
              id="dialog-salary-max"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="15"
              aria-invalid={maxError ? true : undefined}
              aria-describedby={maxError ? "dialog-salary-max-error" : undefined}
              value={draft.salaryMax}
              onChange={(event) => updateSalary("salaryMax", event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, salaryMax: true }))}
            />
          </Field>
          <Field label="Pay period" htmlFor="dialog-salary-period">
            <Select
              items={periodItems}
              value={draft.salaryPeriod}
              disabled={Boolean(salary.period)}
              onValueChange={(value) => {
                if (value) update("salaryPeriod", value as SalaryPeriod);
              }}
            >
              <SelectTrigger id="dialog-salary-period" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periodOrder.map((period) => (
                  <SelectItem key={period} value={period}>
                    {periodItems[period]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        {salaryPreview ? (
          <p className="text-sm text-muted-foreground">
            Shows as <span className="font-medium text-foreground">{salaryPreview}</span>
          </p>
        ) : null}
        <Field label="Stage" htmlFor="dialog-stage">
          <Select
            items={stageItems}
            value={draft.stage}
            onValueChange={(value) => {
              if (value) updateStage(value as Stage);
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
        {live ? (
          <MatchPanel
            application={matchCurrent ? live : { ...live, matchScore: null }}
            cvs={cvOptions}
            selectedCvId={draft.cvFileId}
            onCvChange={(cvFileId) => update("cvFileId", cvFileId)}
            onUpload={uploadCv}
            uploading={uploading}
            details={matchCurrent ? live.matchDetails : null}
            checkedAt={live.matchCheckedAt}
            pending={matching}
            onCheck={() => void checkMatch()}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Save the application first, then you can upload a CV and check it against the job description.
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
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

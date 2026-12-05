"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ResumePreview } from "@/components/resumes/resume-preview";
import { RewritePicker } from "@/components/resumes/rewrite-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  applyBulletText,
  blankEducation,
  blankExperience,
  blankProject,
  newEntryId,
  type ResumeContent,
} from "@/lib/resume/content";
import type { ResumeDTO } from "@/lib/resumes";

export function ResumeEditor({
  resume,
  applicationId,
  jobLabel,
}: {
  resume: ResumeDTO;
  applicationId: string | null;
  jobLabel: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(resume.name);
  const [content, setContent] = useState<ResumeContent>(resume.content);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [skillDraft, setSkillDraft] = useState("");
  const snapshot = useRef(JSON.stringify({ name: resume.name, content: resume.content }));
  const latest = useRef({ name: resume.name, content: resume.content });
  const running = useRef(false);
  const queued = useRef(false);
  const flushRef = useRef<() => Promise<void>>(async () => {});
  const serialized = JSON.stringify({ name, content });

  useEffect(() => {
    latest.current = { name, content };
    flushRef.current = flush;
  });

  useEffect(() => {
    if (serialized === snapshot.current) return;
    const handle = window.setTimeout(() => {
      void flushRef.current();
    }, 700);
    return () => window.clearTimeout(handle);
  }, [serialized]);

  async function flush() {
    if (running.current) {
      queued.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        queued.current = false;
        const payload = latest.current;
        const key = JSON.stringify(payload);
        if (key === snapshot.current) break;
        setStatus("saving");
        const response = await fetch(`/api/resumes/${resume.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        if (!response.ok) {
          setStatus("error");
          setError(data?.error ?? "Couldn't save this resume.");
          break;
        }
        snapshot.current = key;
        setError(null);
      } while (queued.current || JSON.stringify(latest.current) !== snapshot.current);
      if (JSON.stringify(latest.current) === snapshot.current) setStatus("saved");
    } finally {
      running.current = false;
    }
  }

  function patch(next: ResumeContent) {
    setContent(next);
  }

  function addSkill() {
    const skill = skillDraft.trim();
    if (!skill) return;
    if (content.skills.some((item) => item.toLowerCase() === skill.toLowerCase())) {
      setSkillDraft("");
      return;
    }
    if (content.skills.length >= 40) return;
    patch({ ...content, skills: [...content.skills, skill.slice(0, 40)] });
    setSkillDraft("");
  }

  async function exportPdf() {
    await flush();
    const response = await fetch(`/api/resumes/${resume.id}/pdf`);
    if (!response.ok) {
      toast.error("Couldn't export that resume.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const filename = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "resume.pdf";
    const download = document.createElement("a");
    download.href = url;
    download.download = filename;
    download.click();
    URL.revokeObjectURL(url);
  }

  async function duplicate() {
    await flush();
    const response = await fetch(`/api/resumes/${resume.id}/duplicate`, { method: "POST" });
    const data = (await response.json().catch(() => null)) as { resume?: { id: string }; error?: string } | null;
    if (!response.ok || !data?.resume) {
      toast.error(data?.error ?? "Couldn't duplicate that resume.");
      return;
    }
    toast.success("Resume duplicated");
    router.push(`/resumes/${data.resume.id}`);
    router.refresh();
  }

  async function remove() {
    setDeleting(true);
    const response = await fetch(`/api/resumes/${resume.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!response.ok) {
      toast.error("Couldn't delete that resume.");
      return;
    }
    toast.success("Resume deleted");
    router.push("/resumes");
    router.refresh();
  }

  const statusLabel = status === "saving" ? "Saving…" : status === "error" ? "Not saved" : "Saved";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="w-full min-w-0 sm:flex-1">
          <Link href="/resumes" className="block text-sm text-muted-foreground hover:text-foreground">
            All resumes
          </Link>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Resume name"
            className="mt-2 block h-auto w-full max-w-xl border-transparent bg-transparent px-0 py-1 text-3xl leading-tight font-heading tracking-tight shadow-none focus-visible:border-border md:text-3xl"
          />
          <p className="mt-1 text-sm text-muted-foreground" role="status">
            {statusLabel}
            {error ? ` — ${error}` : ". Changes save on their own."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => void duplicate()}>
            Duplicate
          </Button>
          <Button type="button" variant="outline" onClick={() => void exportPdf()}>
            Export PDF
          </Button>
          <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </div>
      </div>

      {jobLabel && (
        <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
          Improving bullets for {jobLabel}. Suggestions may use that job&apos;s missing keywords. Keep them truthful.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
        <div className="space-y-4">
          <Section title="Contact">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name" value={content.contact.fullName} onChange={(value) => patch({ ...content, contact: { ...content.contact, fullName: value } })} />
              <Field label="Email" value={content.contact.email} onChange={(value) => patch({ ...content, contact: { ...content.contact, email: value } })} />
              <Field label="Phone" value={content.contact.phone} onChange={(value) => patch({ ...content, contact: { ...content.contact, phone: value } })} />
              <Field label="Location" value={content.contact.location} onChange={(value) => patch({ ...content, contact: { ...content.contact, location: value } })} />
              <Field label="Website" value={content.contact.website} onChange={(value) => patch({ ...content, contact: { ...content.contact, website: value } })} className="sm:col-span-2" />
            </div>
          </Section>

          <Section title="Summary">
            <Textarea
              value={content.summary}
              rows={4}
              onChange={(event) => patch({ ...content, summary: event.target.value })}
              placeholder="Two or three sentences about the work you do."
              aria-label="Summary"
            />
          </Section>

          <Section
            title="Experience"
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => patch({ ...content, experience: [...content.experience, blankExperience()] })}>
                Add role
              </Button>
            }
          >
            <div className="space-y-4">
              {content.experience.length === 0 && (
                <p className="text-sm text-muted-foreground">Add a role with a title, company, dates, and bullets.</p>
              )}
              {content.experience.map((entry, index) => (
                <div key={entry.id} className="space-y-3 rounded-lg bg-background/60 p-3 ring-1 ring-foreground/10">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Title" value={entry.title} onChange={(value) => updateExperience(content, patch, entry.id, { title: value })} />
                    <Field label="Company" value={entry.company} onChange={(value) => updateExperience(content, patch, entry.id, { company: value })} />
                    <Field label="Start" value={entry.startDate} onChange={(value) => updateExperience(content, patch, entry.id, { startDate: value })} placeholder="2022" />
                    <Field label="End" value={entry.endDate} onChange={(value) => updateExperience(content, patch, entry.id, { endDate: value })} placeholder="Present" />
                    <Field label="Location" value={entry.location} onChange={(value) => updateExperience(content, patch, entry.id, { location: value })} className="sm:col-span-2" />
                  </div>
                  <div className="space-y-2">
                    {entry.bullets.map((bullet) => (
                      <div key={bullet.id} className="space-y-2">
                        <div className="flex items-start gap-2">
                          <Textarea
                            value={bullet.text}
                            rows={2}
                            aria-label={`Bullet ${index + 1}`}
                            onChange={(event) =>
                              patch(
                                applyBulletText(content, { kind: "experience", entryId: entry.id, bulletId: bullet.id }, event.target.value),
                              )
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              updateExperience(content, patch, entry.id, {
                                bullets: entry.bullets.filter((item) => item.id !== bullet.id),
                              })
                            }
                          >
                            Remove
                          </Button>
                        </div>
                        <RewritePicker
                          bullet={bullet.text}
                          applicationId={applicationId}
                          onUse={(text) =>
                            patch(applyBulletText(content, { kind: "experience", entryId: entry.id, bulletId: bullet.id }, text))
                          }
                        />
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateExperience(content, patch, entry.id, {
                          bullets: [...entry.bullets, { id: newEntryId(), text: "" }],
                        })
                      }
                    >
                      Add bullet
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => patch({ ...content, experience: content.experience.filter((item) => item.id !== entry.id) })}
                  >
                    Remove role
                  </Button>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="Education"
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => patch({ ...content, education: [...content.education, blankEducation()] })}>
                Add school
              </Button>
            }
          >
            <div className="space-y-3">
              {content.education.map((entry) => (
                <div key={entry.id} className="grid gap-3 rounded-lg bg-background/60 p-3 ring-1 ring-foreground/10 sm:grid-cols-2">
                  <Field label="School" value={entry.school} onChange={(value) => updateEducation(content, patch, entry.id, { school: value })} />
                  <Field label="Degree" value={entry.degree} onChange={(value) => updateEducation(content, patch, entry.id, { degree: value })} />
                  <Field label="Field" value={entry.field} onChange={(value) => updateEducation(content, patch, entry.id, { field: value })} />
                  <Field label="Start" value={entry.startDate} onChange={(value) => updateEducation(content, patch, entry.id, { startDate: value })} />
                  <Field label="End" value={entry.endDate} onChange={(value) => updateEducation(content, patch, entry.id, { endDate: value })} />
                  <div className="flex items-end">
                    <Button type="button" variant="ghost" size="sm" onClick={() => patch({ ...content, education: content.education.filter((item) => item.id !== entry.id) })}>
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section
            title="Projects"
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => patch({ ...content, projects: [...content.projects, blankProject()] })}>
                Add project
              </Button>
            }
          >
            <div className="space-y-3">
              {content.projects.map((entry) => (
                <div key={entry.id} className="space-y-3 rounded-lg bg-background/60 p-3 ring-1 ring-foreground/10">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Name" value={entry.name} onChange={(value) => updateProject(content, patch, entry.id, { name: value })} />
                    <Field label="Link" value={entry.url} onChange={(value) => updateProject(content, patch, entry.id, { url: value })} />
                  </div>
                  <Textarea
                    value={entry.description}
                    rows={2}
                    aria-label="Project description"
                    onChange={(event) => updateProject(content, patch, entry.id, { description: event.target.value })}
                  />
                  {entry.bullets.map((bullet) => (
                    <div key={bullet.id} className="space-y-2">
                      <Textarea
                        value={bullet.text}
                        rows={2}
                        aria-label="Project bullet"
                        onChange={(event) =>
                          patch(applyBulletText(content, { kind: "project", entryId: entry.id, bulletId: bullet.id }, event.target.value))
                        }
                      />
                      <RewritePicker
                        bullet={bullet.text}
                        applicationId={applicationId}
                        onUse={(text) =>
                          patch(applyBulletText(content, { kind: "project", entryId: entry.id, bulletId: bullet.id }, text))
                        }
                      />
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateProject(content, patch, entry.id, {
                          bullets: [...entry.bullets, { id: newEntryId(), text: "" }],
                        })
                      }
                    >
                      Add bullet
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => patch({ ...content, projects: content.projects.filter((item) => item.id !== entry.id) })}>
                      Remove project
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Skills">
            <div className="flex flex-wrap gap-2">
              {content.skills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground"
                  onClick={() => patch({ ...content, skills: content.skills.filter((item) => item !== skill) })}
                >
                  {skill}
                  <span className="sr-only">, remove</span>
                  <span aria-hidden> ×</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <Input
                value={skillDraft}
                placeholder="Add a skill"
                aria-label="Add a skill"
                onChange={(event) => setSkillDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addSkill();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={addSkill}>
                Add
              </Button>
            </div>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-20">
          <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Live preview</p>
          <ResumePreview content={content} />
        </aside>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this resume?</AlertDialogTitle>
            <AlertDialogDescription>
              {name || "This resume"} will be removed. Applications that used it keep their history, without the resume link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => void remove()}>
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-heading text-xl tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="mt-1.5" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function updateExperience(
  content: ResumeContent,
  patch: (next: ResumeContent) => void,
  id: string,
  partial: Partial<ResumeContent["experience"][number]>,
) {
  patch({
    ...content,
    experience: content.experience.map((entry) => (entry.id === id ? { ...entry, ...partial } : entry)),
  });
}

function updateEducation(
  content: ResumeContent,
  patch: (next: ResumeContent) => void,
  id: string,
  partial: Partial<ResumeContent["education"][number]>,
) {
  patch({
    ...content,
    education: content.education.map((entry) => (entry.id === id ? { ...entry, ...partial } : entry)),
  });
}

function updateProject(
  content: ResumeContent,
  patch: (next: ResumeContent) => void,
  id: string,
  partial: Partial<ResumeContent["projects"][number]>,
) {
  patch({
    ...content,
    projects: content.projects.map((entry) => (entry.id === id ? { ...entry, ...partial } : entry)),
  });
}

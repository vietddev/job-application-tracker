import { z } from "zod";

const idSchema = z.string().trim().min(1).max(80);
const shortText = z.string().trim().max(160);
const bulletText = z.string().trim().max(500);

export const bulletSchema = z.object({
  id: idSchema,
  text: bulletText,
});

export const experienceSchema = z.object({
  id: idSchema,
  title: shortText,
  company: shortText,
  location: shortText,
  startDate: shortText,
  endDate: shortText,
  bullets: z.array(bulletSchema).max(12),
});

export const educationSchema = z.object({
  id: idSchema,
  school: shortText,
  degree: shortText,
  field: shortText,
  startDate: shortText,
  endDate: shortText,
  details: z.string().trim().max(400),
});

export const projectSchema = z.object({
  id: idSchema,
  name: shortText,
  url: shortText,
  description: z.string().trim().max(400),
  bullets: z.array(bulletSchema).max(8),
});

export const resumeContentSchema = z.object({
  contact: z.object({
    fullName: shortText,
    email: shortText,
    phone: shortText,
    location: shortText,
    website: shortText,
  }),
  summary: z.string().trim().max(2000),
  experience: z.array(experienceSchema).max(20),
  education: z.array(educationSchema).max(10),
  projects: z.array(projectSchema).max(10),
  skills: z.array(z.string().trim().min(1).max(40)).max(40),
});

export type ResumeBullet = z.infer<typeof bulletSchema>;
export type ExperienceEntry = z.infer<typeof experienceSchema>;
export type EducationEntry = z.infer<typeof educationSchema>;
export type ProjectEntry = z.infer<typeof projectSchema>;
export type ResumeContent = z.infer<typeof resumeContentSchema>;

export type BulletTarget =
  | { kind: "summary" }
  | { kind: "experience"; entryId: string; bulletId: string }
  | { kind: "project"; entryId: string; bulletId: string };

export function emptyResumeContent(fullName = ""): ResumeContent {
  return {
    contact: { fullName, email: "", phone: "", location: "", website: "" },
    summary: "",
    experience: [],
    education: [],
    projects: [],
    skills: [],
  };
}

export function parseResumeContent(value: unknown): ResumeContent | null {
  const parsed = resumeContentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function coerceResumeContent(value: unknown, fullName = ""): ResumeContent {
  return parseResumeContent(value) ?? emptyResumeContent(fullName);
}

export function newEntryId() {
  return crypto.randomUUID();
}

export function blankExperience(): ExperienceEntry {
  return {
    id: newEntryId(),
    title: "",
    company: "",
    location: "",
    startDate: "",
    endDate: "",
    bullets: [{ id: newEntryId(), text: "" }],
  };
}

export function blankEducation(): EducationEntry {
  return {
    id: newEntryId(),
    school: "",
    degree: "",
    field: "",
    startDate: "",
    endDate: "",
    details: "",
  };
}

export function blankProject(): ProjectEntry {
  return {
    id: newEntryId(),
    name: "",
    url: "",
    description: "",
    bullets: [],
  };
}

export function applyBulletText(
  content: ResumeContent,
  target: BulletTarget,
  text: string,
): ResumeContent {
  if (target.kind === "summary") {
    return { ...content, summary: text };
  }
  if (target.kind === "experience") {
    return {
      ...content,
      experience: content.experience.map((entry) =>
        entry.id === target.entryId
          ? {
              ...entry,
              bullets: entry.bullets.map((bullet) =>
                bullet.id === target.bulletId ? { ...bullet, text } : bullet,
              ),
            }
          : entry,
      ),
    };
  }
  return {
    ...content,
    projects: content.projects.map((entry) =>
      entry.id === target.entryId
        ? {
            ...entry,
            bullets: entry.bullets.map((bullet) =>
              bullet.id === target.bulletId ? { ...bullet, text } : bullet,
            ),
          }
        : entry,
    ),
  };
}

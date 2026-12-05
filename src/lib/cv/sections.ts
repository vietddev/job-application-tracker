import { z } from "zod";

export const SECTION_KEYS = ["contact", "summary", "experience", "education", "projects", "skills"] as const;

export type CvSectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_LABELS: Record<CvSectionKey, string> = {
  contact: "Contact",
  summary: "Summary",
  experience: "Experience",
  education: "Education",
  projects: "Projects",
  skills: "Skills",
};

const STANDARD_HEADINGS: CvSectionKey[] = ["summary", "experience", "education", "skills"];

const HEADING_PATTERNS: Record<CvSectionKey, RegExp> = {
  contact: /^(contact|contact information|contact info|personal details|personal information|personal info)$/i,
  summary:
    /^(summary|professional summary|career summary|profile|professional profile|about|about me|objective|career objective|yhteenveto|profiili|sammanfattning)$/i,
  experience:
    /^(experience|work experience|professional experience|employment|employment history|work history|relevant experience|professional history|tyokokemus|kokemus|arbetslivserfarenhet|arbetserfarenhet)$/i,
  education: /^(education|academic background|academics|education and training|koulutus|utbildning)$/i,
  projects: /^(projects|personal projects|selected projects|side projects|key projects|projektit|projekt)$/i,
  skills:
    /^(skills|technical skills|core skills|core competencies|competencies|technologies|tools|technical tools|skills and tools|taidot|osaaminen|kielitaito|certificates|certifications|licences|licenses|kortit|sertifikaatit|patevyydet|kompetenser|fardigheter)$/i,
};

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/;

export const sectionBodySchema = z.object({
  found: z.boolean(),
  text: z.string(),
  heading: z.string().nullable(),
});

export const cvSectionsSchema = z.object({
  contact: sectionBodySchema,
  summary: sectionBodySchema,
  experience: sectionBodySchema,
  education: sectionBodySchema,
  projects: sectionBodySchema,
  skills: sectionBodySchema,
});

export type CvSectionBody = z.infer<typeof sectionBodySchema>;
export type CvSections = z.infer<typeof cvSectionsSchema>;

export type CvBullet = {
  line: number;
  text: string;
};

export type PositionedText = {
  text: string;
  x: number;
  y: number;
};

const BULLET = /^\s*(?:[•●▪◦\-\*\u2022\u25E6]|\d{1,2}[.)])\s+(\S.*)$/;

export function emptySections(): CvSections {
  return {
    contact: { found: false, text: "", heading: null },
    summary: { found: false, text: "", heading: null },
    experience: { found: false, text: "", heading: null },
    education: { found: false, text: "", heading: null },
    projects: { found: false, text: "", heading: null },
    skills: { found: false, text: "", heading: null },
  };
}

export function normalizeNewlines(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function wordCount(text: string) {
  const words = text.trim().match(/[A-Za-z0-9\u00C0-\u024F][A-Za-z0-9\u00C0-\u024F+.#-]*/g);
  return words?.length ?? 0;
}

export function hasContactSignal(text: string) {
  return EMAIL.test(text) || PHONE.test(text);
}

export function normalizeHeading(line: string) {
  return line
    .replace(/^#{1,6}\s*/, "")
    .replace(/[:：]\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function foldHeading(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "");
}

export function matchHeading(line: string): CvSectionKey | null {
  const cleaned = foldHeading(normalizeHeading(line));
  if (!cleaned || cleaned.length > 40) return null;
  if (cleaned.split(" ").length > 5) return null;
  if (BULLET.test(line)) return null;
  for (const key of SECTION_KEYS) {
    if (HEADING_PATTERNS[key].test(cleaned)) return key;
  }
  return null;
}

export function detectSections(text: string): CvSections {
  const sections = emptySections();
  const buckets: Record<CvSectionKey, string[]> = {
    contact: [],
    summary: [],
    experience: [],
    education: [],
    projects: [],
    skills: [],
  };
  const preamble: string[] = [];
  let current: CvSectionKey | null = null;

  for (const line of normalizeNewlines(text).split("\n")) {
    const heading = matchHeading(line);
    if (heading) {
      current = heading;
      sections[heading].found = true;
      sections[heading].heading = normalizeHeading(line);
      continue;
    }
    if (current) buckets[current].push(line);
    else preamble.push(line);
  }

  for (const key of SECTION_KEYS) {
    sections[key].text = buckets[key].join("\n").trim();
  }

  const pre = preamble.join("\n").trim();
  if (!sections.contact.found && hasContactSignal(pre)) {
    sections.contact.found = true;
    sections.contact.text = pre;
  } else if (sections.contact.found && !sections.contact.text && pre && hasContactSignal(pre)) {
    sections.contact.text = pre;
  }

  return sections;
}

export function missingStandardHeadings(sections: CvSections) {
  return STANDARD_HEADINGS.filter((key) => !sections[key].found);
}

export function extractBullets(text: string): CvBullet[] {
  const bullets: CvBullet[] = [];
  normalizeNewlines(text)
    .split("\n")
    .forEach((line, index) => {
      const match = BULLET.exec(line);
      if (!match) return;
      const body = match[1].trim();
      if (body.length < 2) return;
      bullets.push({ line: index + 1, text: body });
    });
  return bullets;
}

function rangeOverlap(left: [number, number], right: [number, number]) {
  const start = Math.max(Math.min(left[0], left[1]), Math.min(right[0], right[1]));
  const end = Math.min(Math.max(left[0], left[1]), Math.max(right[0], right[1]));
  const overlap = end - start;
  if (overlap <= 0) return 0;
  const shorter = Math.min(Math.abs(left[1] - left[0]), Math.abs(right[1] - right[0]));
  if (shorter <= 0) return 0;
  return overlap / shorter;
}

/** Two clusters of text that share a vertical band, typical of a two-column PDF. */
export function looksLikeMultiColumn(items: PositionedText[]) {
  const usable = items.filter((item) => item.text.trim().length >= 2);
  if (usable.length < 12) return false;
  const left = usable.filter((item) => item.x < 270);
  const right = usable.filter((item) => item.x >= 310);
  if (left.length < 6 || right.length < 6) return false;
  const leftYs = left.map((item) => item.y);
  const rightYs = right.map((item) => item.y);
  const overlap = rangeOverlap(
    [Math.min(...leftYs), Math.max(...leftYs)],
    [Math.min(...rightYs), Math.max(...rightYs)],
  );
  return overlap >= 0.45;
}

/** Short non-bullet lines, or lines with a wide interior gap, when positions are unavailable. */
export function looksLikeFragmentedColumns(text: string) {
  const lines = normalizeNewlines(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const gaps = lines.filter((line) => /\S\s{3,}\S/.test(line) && line.length > 30);
  if (gaps.length >= 4) return true;
  if (lines.length < 18) return false;
  const prose = lines.filter((line) => !BULLET.test(line) && !matchHeading(line));
  if (prose.length < 14) return false;
  const short = prose.filter((line) => line.length < 22);
  return short.length / prose.length >= 0.55;
}

export function parseSections(value: unknown): CvSections | null {
  const parsed = cvSectionsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

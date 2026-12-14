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
  contact: /^(contact|contact information|contact info|personal details|personal information|personal info|contact details|yhteystiedot|kontakt|kontaktuppgifter|contacto|lien he|联系方式|الاتصال)$/i,
  summary:
    /^(summary|professional summary|career summary|profile|professional profile|about|about me|objective|career objective|yhteenveto|profiili|sammanfattning|personal statement|career profile|tiivistelma|profil|resumen|tom tat|个人简介|ملخص)$/i,
  experience:
    /^(experience|work experience|professional experience|employment|employment history|work history|relevant experience|professional history|tyokokemus|kokemus|arbetslivserfarenhet|arbetserfarenhet|volunteer experience|volunteering|volunteer work|internships?|vapaaehtoistyo|berufserfahrung|experience professionnelle|experiencia|kinh nghiem|工作经验|الخبرة)$/i,
  education: /^(education|academic background|academics|education and training|koulutus|utbildning|academic qualifications|qualifications|courses|coursework|opinnot|ausbildung|formation|educacion|hoc van|教育背景|التعليم)$/i,
  projects: /^(projects|personal projects|selected projects|side projects|key projects|projektit|projekt|portfolio|project experience|hackathons?|projekte|projets|proyectos|du an|项目|المشاريع)$/i,
  skills:
    /^(skills|technical skills|core skills|core competencies|competencies|technologies|tools|technical tools|skills and tools|taidot|osaaminen|kielitaito|certificates|certifications|licences|licenses|kortit|sertifikaatit|patevyydet|kompetenser|fardigheter|tech stack|languages|kielet|sprak|kenntnisse|competences|habilidades|ky nang|技能|المهارات)$/i,
};

const EMAIL = /[A-Z0-9._%+-]{1,128}@[A-Z0-9.-]{1,255}\.[A-Z]{2,}/i;
const PHONE = /(?:\+?\d[\d \t().-]{5,}\d)/g;
const URL_OR_EMAIL = /(?:\S{1,128}@\S+|(?:https?:\/\/|www\.)\S+|\b[\w.-]{1,255}\.(?:com|org|io|net|fi|dev|app)\/\S*)/gi;

export function stripContactFields(line: string) {
  return line.replace(URL_OR_EMAIL, " ").trim();
}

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

export const BULLET = /^\s*(?:[•●▪◦►‣➤✓→·○■✔]\s*|(?:[-*+–—]|\d{1,3}[.)]|\(\d{1,3}\))\s+)(\S.*)$/;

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
  if (/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}]/u.test(text)) {
    const segments = new Intl.Segmenter(undefined, { granularity: "word" }).segment(text);
    let count = 0;
    for (const segment of segments) if (segment.isWordLike) count++;
    return count;
  }
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}+.#-]*/gu);
  return words?.length ?? 0;
}

export function hasContactSignal(text: string) {
  if (EMAIL.test(text)) return true;
  return (text.match(PHONE) ?? []).some((candidate) => {
    const digits = candidate.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return false;
    if (/^(?:19|20)\d{2}\s*[-. ]\s*(?:(?:19|20)\d{2}|\d{1,2}[-. ]\d{1,2})$/.test(candidate)) return false;
    if (/^\d{1,2}[-. ]\d{1,2}[-. ]\d{4}$/.test(candidate)) return false;
    return /[+ ()-]/.test(candidate) || /^0\d{7,}$/.test(candidate);
  });
}

export function normalizeHeading(line: string) {
  return line.trim()
    .replace(/^(?:\d+[.)]|\p{Extended_Pictographic})\s+/u, "")
    .replace(/^#{1,6}\s*/, "")
    .replace(/[:：—–]\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function foldHeading(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "");
}

export function matchHeading(line: string): CvSectionKey | null {
  if (line.length > 120) return null;
  const cleaned = foldHeading(normalizeHeading(line));
  if (!cleaned || cleaned.length > 40) return null;
  if (cleaned.split(" ").length > 5) return null;

  for (const key of SECTION_KEYS) {
    if (HEADING_PATTERNS[key].test(cleaned)) return key;
  }
  return null;
}

/** Preserve the original heading as provenance even when several sections share a bucket. */
export function sectionLines(text: string) {
  let key: CvSectionKey | null = null;
  let heading: string | null = null;
  const rows: { key: CvSectionKey | null; heading: string | null; body: string; line: number }[] = [];
  for (const [index, raw] of normalizeNewlines(text).split("\n").entries()) {
    const line = raw.trim();
    const prefix = /^([^:：]{1,48})[:：]\s*(.+)$/.exec(line);
    const section = matchHeading(prefix?.[1] ?? line);
    if (section) {
      key = section;
      heading = normalizeHeading(prefix?.[1] ?? line);
    }
    const body = section ? prefix?.[2] ?? "" : line;
    rows.push({ key, heading, body, line: index + 1 });
  }
  return rows;
}

export function detectSections(text: string): CvSections {
  const sections = emptySections();
  const buckets: Record<CvSectionKey, string[]> = {
    contact: [], summary: [], experience: [], education: [], projects: [], skills: [],
  };
  const rows = sectionLines(text);
  for (const { key, heading, body } of rows) {
    if (key) {
      sections[key].heading ??= heading;
      buckets[key].push(body);
    }
    if (key !== "contact" && hasContactSignal(body)) buckets.contact.push(body);
  }
  for (const key of SECTION_KEYS) {
    const section = sections[key];
    section.text = buckets[key].join("\n").trim();
    const words = section.text.toLowerCase().match(/\p{L}[\p{L}\p{M}+#]*/gu) ?? [];
    section.found = key === "contact" ? hasContactSignal(section.text)
      : words.length > 0 && (words.length < 4 || new Set(words).size > 1);
  }
  return sections;
}

export function missingStandardHeadings(sections: CvSections) {
  return STANDARD_HEADINGS.filter((key) => !sections[key].found);
}

export function extractBullets(text: string): CvBullet[] {
  const bullets: CvBullet[] = [];
  let active: CvBullet | undefined;
  for (const [index, line] of normalizeNewlines(text).split("\n").entries()) {
    const match = BULLET.exec(line);
    if (match) {
      active = { line: index + 1, text: match[1].trim() };
      bullets.push(active);
    } else if (active && !/[.!?]$/.test(active.text) && !matchHeading(line) &&
      /^(?:\s+\S|[\p{Ll}\p{N}])/u.test(line) && !hasContactSignal(line)) {
      active.text += " " + line.trim();
    } else {
      active = undefined;
    }
  }
  return bullets.filter((item) => item.text.length > 1);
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

/** A sidebar has its own vertical flow. Aligned dates and short right-edge labels do not. */
export function columnBoundary(items: PositionedText[], pageWidth = 612) {
  const usable = items.filter((item) => item.text.trim().length > 1);
  const left = usable.filter((item) => item.x < pageWidth * 0.3);
  if (left.length < 4) return null;
  const columns = new Map<number, PositionedText[]>();
  for (const item of usable) {
    if (item.x < pageWidth * 0.34 || item.x > pageWidth * 0.84) continue;
    if (/^(?:\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|present|current|now|[. ,/–—-])+$/i.test(item.text.trim().slice(0, 40))) continue;
    const bin = Math.round(item.x / (pageWidth * 0.025));
    const group = columns.get(bin) ?? [];
    group.push(item);
    columns.set(bin, group);
  }
  const span = (lines: PositionedText[]): [number, number] =>
    lines.reduce<[number, number]>(([lo, hi], item) => [Math.min(lo, item.y), Math.max(hi, item.y)], [Infinity, -Infinity]);
  const leftSpan = span(left);
  for (const right of columns.values()) {
    if (new Set(right.map((item) => Math.round(item.y))).size < 4) continue;
    if (rangeOverlap(leftSpan, span(right)) < 0.3) continue;
    const distinct = new Set(right.map((item) => item.text.trim()));
    const content = right.some((item) => matchHeading(item.text) || BULLET.test(item.text) || wordCount(item.text) >= 4);
    if (content || (distinct.size >= 4 && right[0].x < pageWidth * 0.68)) return right[0].x - pageWidth * 0.02;
  }
  return null;
}

export function looksLikeMultiColumn(items: PositionedText[], pageWidth?: number) {
  return columnBoundary(items, pageWidth) != null;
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

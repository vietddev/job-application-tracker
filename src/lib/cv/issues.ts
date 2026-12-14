import { z } from "zod";
import type { CvProfile } from "@/lib/cv/profile";
import {
  looksLikeFragmentedColumns,
  looksLikeMultiColumn,
  missingStandardHeadings,
  SECTION_LABELS,
  wordCount,
  type CvSectionKey,
  type CvSections,
  type PositionedText,
} from "@/lib/cv/sections";

export const ISSUE_CODES = [
  "no_text",
  "language_support",
  "multi_column",
  "tables_or_odd_characters",
  "missing_headings",
] as const;

export type CvIssueCode = (typeof ISSUE_CODES)[number];

export const cvIssueSchema = z.object({
  code: z.enum(ISSUE_CODES),
  title: z.string(),
  detail: z.string(),
  severity: z.enum(["high", "medium"]),
});

export type CvIssue = z.infer<typeof cvIssueSchema>;

export type ExtractSignals = {
  /** Text positions from a single page. Used when the caller already clustered them. */
  items?: PositionedText[];
  /** Set when any page looks like more than one column. */
  multiColumn?: boolean;
  hasTable?: boolean;
};

const ODD_CHARACTERS = /[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F\u2500-\u259F]/;

export function hasExtractableText(text: string) {
  return wordCount(text) > 0;
}

export function limitedLanguageSupport(text: string) {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length > 0 && letters.filter((letter) => /\p{Script=Latin}/u.test(letter)).length < letters.length / 2;
}

export function hasOddCharacters(text: string) {
  if (ODD_CHARACTERS.test(text)) return true;
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length < 40) return false;
  const singles = tokens.filter((token) => token.length === 1 && !/^[aAiI]$/.test(token));
  return singles.length / tokens.length > 0.18;
}

export function hasTableMarkup(text: string, hasTable = false) {
  if (hasTable) return true;
  return text.split("\n").some((line) => (line.match(/\|/g) ?? []).length >= 2);
}

export function detectIssues(
  text: string,
  sections: CvSections,
  signals: ExtractSignals = {},
  profile: CvProfile = "tech",
): CvIssue[] {
  if (!hasExtractableText(text)) {
    return [
      {
        code: "no_text",
        title: "No extractable text",
        detail:
          "Harbor couldn't read words from this file. It looks like a scanned image. Export a PDF with selectable text, or upload a DOCX.",
        severity: "high",
      },
    ];
  }

  const issues: CvIssue[] = [];
  if (limitedLanguageSupport(text)) {
    issues.push({
      code: "language_support",
      title: "Limited language support",
      detail: "Harbor read the text but may miss skills and headings in this language. Review the extracted sections.",
      severity: "medium",
    });
  }
  const multiColumn =
    signals.multiColumn ??
    (signals.items && signals.items.length > 0
      ? looksLikeMultiColumn(signals.items)
      : looksLikeFragmentedColumns(text));
  if (multiColumn) {
    issues.push({
      code: "multi_column",
      title: "Likely multi-column layout",
      detail:
        "The text appears to sit in more than one column. Many applicant systems read columns out of order. A single column is safer.",
      severity: "high",
    });
  }

  if (hasOddCharacters(text) || hasTableMarkup(text, signals.hasTable)) {
    issues.push({
      code: "tables_or_odd_characters",
      title: "Text in tables or odd characters",
      detail:
        "Harbor found a table or characters that often come from text boxes and icons. Applicant systems often skip that text.",
      severity: "high",
    });
  }

  const required: CvSectionKey[] =
    profile === "service" ? ["summary", "experience", "skills"] : ["summary", "experience", "education", "skills"];
  const missing = (profile === "service" ? required : missingStandardHeadings(sections)).filter(
    (key) => !sections[key].found,
  );
  if (missing.length > 0) {
    const names = missing.map((key) => SECTION_LABELS[key]).join(", ");
    const expected =
      profile === "service"
        ? "Use Summary, Experience, and Skills. Education and Projects are optional for shift work."
        : "Use Summary, Experience, Education, and Skills so a parser can find them.";
    issues.push({
      code: "missing_headings",
      title: "Missing standard headings",
      detail: `Harbor didn't find these headings: ${names}. ${expected}`,
      severity: "medium",
    });
  }

  return issues;
}

export function parseIssues(value: unknown): CvIssue[] | null {
  const parsed = z.array(cvIssueSchema).safeParse(value);
  return parsed.success ? parsed.data : null;
}

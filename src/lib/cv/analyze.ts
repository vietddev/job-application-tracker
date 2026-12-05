import { detectIssues, type ExtractSignals } from "@/lib/cv/issues";
import { scoreOverall, type OverallDetails } from "@/lib/cv/overall";
import { cvProfile } from "@/lib/cv/profile";
import { detectSections, normalizeNewlines, type CvSections } from "@/lib/cv/sections";
import type { CvIssue } from "@/lib/cv/issues";

export const MAX_EXTRACTED_CHARS = 200_000;

export type CvAnalysis = {
  text: string;
  sections: CvSections;
  issues: CvIssue[];
  overallScore: number;
  overallDetails: OverallDetails;
};

export function analyzeCvText(raw: string, signals: ExtractSignals = {}): CvAnalysis {
  const text = normalizeNewlines(raw).trim().slice(0, MAX_EXTRACTED_CHARS);
  const sections = detectSections(text);
  const issues = detectIssues(text, sections, signals, cvProfile(text));
  const overallDetails = scoreOverall(text, sections, issues);
  return {
    text,
    sections,
    issues,
    overallScore: overallDetails.score,
    overallDetails,
  };
}

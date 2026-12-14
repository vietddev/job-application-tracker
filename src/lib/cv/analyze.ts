import { detectIssues, type ExtractSignals } from "@/lib/cv/issues";
import { scoreOverall, type OverallDetails } from "@/lib/cv/overall";
import { cvProfile, type CvProfile } from "@/lib/cv/profile";
import { detectSections, normalizeNewlines, type CvSections } from "@/lib/cv/sections";
import type { CvIssue } from "@/lib/cv/issues";

export const MAX_EXTRACTED_CHARS = 200_000;
export const ANALYSIS_VERSION = 2;

export type CvAnalysis = {
  profile: CvProfile;
  signals: ExtractSignals;
  text: string;
  sections: CvSections;
  issues: CvIssue[];
  overallScore: number;
  overallDetails: OverallDetails;
};

export function analyzeCvText(raw: string, signals: ExtractSignals = {}, override?: CvProfile): CvAnalysis {
  const text = normalizeNewlines(raw).trim().slice(0, MAX_EXTRACTED_CHARS);
  const sections = detectSections(text);
  const profile = override ?? cvProfile(text);
  const issues = detectIssues(text, sections, signals, profile);
  const overallDetails = scoreOverall(text, sections, issues, profile);
  return {
    profile,
    signals,
    text,
    sections,
    issues,
    overallScore: overallDetails.score,
    overallDetails,
  };
}

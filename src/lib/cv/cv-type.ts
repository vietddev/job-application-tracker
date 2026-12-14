import { analyzeCvText, type CvAnalysis } from "@/lib/cv/analyze";
import { cvProfile } from "@/lib/cv/profile";

export const CV_TYPES = ["TECH", "REGULAR"] as const;

export type CvType = (typeof CV_TYPES)[number];

export const REGULAR_CV_NOTE =
  "Regular jobs are usually hired without an ATS, so the score is simply how many of the job ad's keywords your CV covers.";

/** Service work (café, shop, cleaning, warehouse) is a regular CV. Everything else is tech. */
export function detectCvType(text: string): CvType {
  return cvProfile(text) === "service" ? "REGULAR" : "TECH";
}

export function chosenCvType(value: string | null | undefined): CvType | null {
  if (value === "TECH" || value === "REGULAR") return value;
  return null;
}

/** A chosen type wins. Otherwise Harbor reads the CV text. */
export function resolveCvType(text: string, chosen?: string | null): CvType {
  return chosenCvType(chosen) ?? detectCvType(text);
}

/** Tech keeps the ATS check. Regular keeps the parsed text and drops the ATS score. */
export function applyCvType(analysis: CvAnalysis, cvType: CvType) {
  if (cvType === "TECH") {
    if (analysis.profile !== "tech") analysis = analyzeCvText(analysis.text, analysis.signals, "tech");
    return {
      cvType,
      text: analysis.text,
      sections: analysis.sections,
      issues: analysis.issues,
      overallScore: analysis.overallScore as number | null,
      overallDetails: analysis.overallDetails,
    };
  }
  return {
    cvType,
    text: analysis.text,
    sections: analysis.sections,
    issues: [],
    overallScore: null,
    overallDetails: null,
  };
}

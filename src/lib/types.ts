import type { MatchDetails } from "@/lib/cv/job-match";
import type { SalaryPeriod } from "@/lib/salary";

export const STAGES = [
  "WISHLIST",
  "APPLIED",
  "INTERVIEWING",
  "OFFER",
  "REJECTED",
] as const;

export type Stage = (typeof STAGES)[number];

export type PublicUser = {
  id: string;
  email: string;
  name: string;
};

export type ApplicationDTO = {
  id: string;
  company: string;
  role: string;
  jobUrl: string | null;
  dateApplied: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: SalaryPeriod;
  notes: string;
  stage: Stage;
  jobDescription: string | null;
  cvFileId: string | null;
  matchScore: number | null;
  matchDetails: MatchDetails | null;
  matchCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Filters = {
  q: string;
  stage: Stage | "";
  from: string;
  to: string;
  salaryMin: string;
  salaryMax: string;
  salaryPeriod: SalaryPeriod | "";
};

export type ViewMode = "board" | "table";

export const EMPTY_FILTERS: Filters = {
  q: "",
  stage: "",
  from: "",
  to: "",
  salaryMin: "",
  salaryMax: "",
  salaryPeriod: "",
};

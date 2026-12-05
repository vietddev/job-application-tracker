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
  dateApplied: string;
  salaryMin: number | null;
  salaryMax: number | null;
  notes: string;
  stage: Stage;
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
};

export type ViewMode = "board" | "table";

export const EMPTY_FILTERS: Filters = {
  q: "",
  stage: "",
  from: "",
  to: "",
  salaryMin: "",
  salaryMax: "",
};

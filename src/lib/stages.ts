import type { Stage } from "@/lib/types";

export const STAGE_META: Record<
  Stage,
  {
    label: string;
    hint: string;
    dot: string;
    column: string;
    badge: string;
    chart: string;
  }
> = {
  WISHLIST: {
    label: "Wishlist",
    hint: "Roles to apply to",
    dot: "bg-stone-400",
    column: "bg-stone-100/70 dark:bg-white/5",
    badge: "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200",
    chart: "#78716c",
  },
  APPLIED: {
    label: "Applied",
    hint: "Waiting to hear back",
    dot: "bg-teal-600 dark:bg-teal-400",
    column: "bg-teal-50/80 dark:bg-teal-950/45",
    badge: "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-100",
    chart: "#0f766e",
  },
  INTERVIEWING: {
    label: "Interviewing",
    hint: "In conversation",
    dot: "bg-amber-500",
    column: "bg-amber-50/80 dark:bg-amber-950/40",
    badge: "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
    chart: "#b45309",
  },
  OFFER: {
    label: "Offer",
    hint: "Offers in hand",
    dot: "bg-emerald-600 dark:bg-emerald-400",
    column: "bg-emerald-50/80 dark:bg-emerald-950/40",
    badge: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-100",
    chart: "#047857",
  },
  REJECTED: {
    label: "Rejected",
    hint: "Closed out",
    dot: "bg-rose-500",
    column: "bg-rose-50/70 dark:bg-rose-950/40",
    badge: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-100",
    chart: "#be123c",
  },
};

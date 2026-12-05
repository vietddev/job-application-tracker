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
    column: "bg-stone-100/70",
    badge: "bg-stone-100 text-stone-700",
    chart: "#78716c",
  },
  APPLIED: {
    label: "Applied",
    hint: "Waiting to hear back",
    dot: "bg-teal-600",
    column: "bg-teal-50/80",
    badge: "bg-teal-50 text-teal-800",
    chart: "#0f766e",
  },
  INTERVIEWING: {
    label: "Interviewing",
    hint: "In conversation",
    dot: "bg-amber-500",
    column: "bg-amber-50/80",
    badge: "bg-amber-50 text-amber-900",
    chart: "#b45309",
  },
  OFFER: {
    label: "Offer",
    hint: "Offers in hand",
    dot: "bg-emerald-600",
    column: "bg-emerald-50/80",
    badge: "bg-emerald-50 text-emerald-800",
    chart: "#047857",
  },
  REJECTED: {
    label: "Rejected",
    hint: "Closed out",
    dot: "bg-rose-500",
    column: "bg-rose-50/70",
    badge: "bg-rose-50 text-rose-800",
    chart: "#be123c",
  },
};

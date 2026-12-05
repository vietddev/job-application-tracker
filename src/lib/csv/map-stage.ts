import { containsPhrase, normalizeLabel } from "@/lib/csv/normalize";
import { STAGES, type Stage } from "@/lib/types";

const GROUPS: { stage: Stage; phrases: string[] }[] = [
  {
    stage: "REJECTED",
    phrases: [
      "no offer",
      "not selected",
      "turned down",
      "unsuccessful",
      "rejected",
      "rejection",
      "declined",
      "decline",
    ],
  },
  {
    stage: "OFFER",
    phrases: ["offer received", "offer extended", "offered", "offer"],
  },
  {
    stage: "INTERVIEWING",
    phrases: [
      "phone screen",
      "technical screen",
      "on site",
      "onsite",
      "interviewing",
      "interviews",
      "interview",
      "in process",
    ],
  },
  {
    stage: "WISHLIST",
    phrases: ["wish list", "wishlist", "bookmarked", "to apply", "prospect", "saved"],
  },
  {
    stage: "APPLIED",
    phrases: ["application submitted", "submitted", "applied", "pending", "in review", "sent"],
  },
];

export function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}

/**
 * Map a free-text status onto the five stages.
 * Empty and unknown values become Applied. `recognized` is false only when
 * the cell had text that didn't match a synonym.
 */
export function mapStage(value: string): { stage: Stage; recognized: boolean } {
  const normalized = normalizeLabel(value);
  if (!normalized) return { stage: "APPLIED", recognized: true };
  if (isStage(value.trim().toUpperCase())) {
    return { stage: value.trim().toUpperCase() as Stage, recognized: true };
  }
  for (const group of GROUPS) {
    for (const phrase of group.phrases) {
      if (containsPhrase(normalized, phrase)) {
        return { stage: group.stage, recognized: true };
      }
    }
  }
  return { stage: "APPLIED", recognized: false };
}

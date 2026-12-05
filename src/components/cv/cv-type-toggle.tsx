"use client";

import type { CvType } from "@/lib/cv/cv-type";
import { cn } from "cn";

const OPTIONS: { value: CvType; label: string }[] = [
  { value: "TECH", label: "Tech" },
  { value: "REGULAR", label: "Regular" },
];

export function CvTypeToggle({
  value,
  onChange,
  disabled,
  allowEmpty = false,
}: {
  value: CvType | null;
  onChange: (value: CvType) => void;
  disabled?: boolean;
  allowEmpty?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="CV type" className="inline-flex rounded-lg bg-muted p-0.5">
      {OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1 text-sm font-medium disabled:cursor-not-allowed",
              selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              allowEmpty && value == null && "text-muted-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function CvTypeBadge({ cvType }: { cvType: CvType }) {
  const regular = cvType === "REGULAR";
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        regular ? "bg-amber-500/15 text-amber-950 dark:text-amber-100" : "bg-primary/15 text-primary",
      )}
    >
      {regular ? "Regular" : "Tech"}
    </span>
  );
}

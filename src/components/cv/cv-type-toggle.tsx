"use client";

import { useRef } from "react";
import type { CvType } from "@/lib/cv/cv-type";
import { cn } from "cn";

type Option = { value: CvType | null; label: string };

const TYPE_OPTIONS: Option[] = [
  { value: "TECH", label: "Tech" },
  { value: "REGULAR", label: "Regular" },
];

/**
 * ARIA radiogroup: one tab stop, arrow keys move and select.
 * With `allowAuto`, an "Auto-detect" option lets Harbor choose from the file.
 */
export function CvTypeToggle({
  value,
  onChange,
  disabled,
  allowAuto = false,
  autoLabel = "Auto-detect",
}: {
  value: CvType | null;
  onChange: (value: CvType | null) => void;
  disabled?: boolean;
  allowAuto?: boolean;
  autoLabel?: string;
}) {
  const options: Option[] = allowAuto ? [{ value: null, label: autoLabel }, ...TYPE_OPTIONS] : TYPE_OPTIONS;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  function move(from: number, step: number) {
    const next = (from + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label="CV type" className="inline-flex rounded-lg bg-muted p-0.5">
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.label}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === selectedIndex ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1);
              } else if (event.key === "Home") {
                event.preventDefault();
                move(0, 0);
              } else if (event.key === "End") {
                event.preventDefault();
                move(options.length - 1, 0);
              }
            }}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1 text-sm font-medium disabled:cursor-not-allowed",
              selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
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

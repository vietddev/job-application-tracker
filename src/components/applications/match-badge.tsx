import { matchBadgeClass } from "@/lib/ats/score";
import { cn } from "cn";

export function MatchBadge({ score }: { score: number | null }) {
  if (score == null) return null;
  return (
    <span
      className={cn(
        "relative inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
        matchBadgeClass(score),
      )}
      title={`Estimated fit ${score}`}
    >
      <span className="sr-only">Estimated fit </span>
      {score}
    </span>
  );
}

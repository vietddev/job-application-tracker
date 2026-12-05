"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { STAGES } from "@/lib/types";
import { STAGE_META } from "@/lib/stages";

export function TimelineChart({
  data,
}: {
  data: { key: string; label: string; count: number }[];
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            width={32}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            contentStyle={{
              background: "var(--popover)",
              color: "var(--popover-foreground)",
              borderRadius: 12,
              border: "1px solid var(--border)",
              fontSize: 13,
            }}
            labelStyle={{ color: "var(--popover-foreground)" }}
            itemStyle={{ color: "var(--popover-foreground)" }}
            formatter={(value) => [value ?? 0, "Applications"]}
          />
          <Bar
            dataKey="count"
            fill="var(--primary)"
            radius={[6, 6, 0, 0]}
            maxBarSize={42}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StageBars({ counts }: { counts: Record<(typeof STAGES)[number], number> }) {
  const max = Math.max(1, ...STAGES.map((stage) => counts[stage]));
  return (
    <ul className="space-y-3">
      {STAGES.map((stage) => (
        <li key={stage}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-medium">{STAGE_META[stage].label}</span>
            <span className="tabular-nums text-muted-foreground">{counts[stage]}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(counts[stage] / max) * 100}%`,
                backgroundColor: STAGE_META[stage].chart,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

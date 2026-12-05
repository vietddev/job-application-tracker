import { parseMoneyToken, type SalaryPeriod } from "@/lib/salary";

export type SalaryParse =
  | { ok: true; min: number | null; max: number | null; period: SalaryPeriod }
  | { ok: false };

const PERIOD_TOKEN =
  /(?:per\s+hour|per\s+month|per\s+year|\/\s*hour|\/\s*month|\/\s*year|\/\s*kk|\/\s*mo|\/\s*yr|\/\s*h|\/\s*v)\b/gi;

function classifyPeriod(match: string): SalaryPeriod {
  const token = match.toLowerCase().replace(/\s+/g, "");
  if (token === "/h" || token === "/hour" || token === "perhour") return "HOUR";
  if (token === "/kk" || token === "/mo" || token === "/month" || token === "permonth") return "MONTH";
  return "YEAR";
}

function extractPeriod(value: string): { text: string; period: SalaryPeriod } | null {
  const found = new Set<SalaryPeriod>();
  const text = value.replace(PERIOD_TOKEN, (match) => {
    found.add(classifyPeriod(match));
    return " ";
  });
  if (found.size > 1) return null;
  return { text: text.replace(/\s+/g, " ").trim(), period: found.values().next().value ?? "YEAR" };
}

/** Parse a salary cell. An empty cell is a valid "no salary" and defaults to yearly. */
export function parseSalaryRange(value: string): SalaryParse {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, min: null, max: null, period: "YEAR" };

  const extracted = extractPeriod(trimmed);
  if (!extracted) return { ok: false };
  const { text, period } = extracted;
  if (!text) return { ok: false };

  const upTo = /^(?:up to|under|at most|max(?:imum)?)\s+(.+)$/i.exec(text);
  if (upTo) {
    const max = parseMoneyToken(upTo[1]);
    if (!max.ok) return { ok: false };
    return { ok: true, min: null, max: max.value, period };
  }

  const atLeast = /^(?:from|over|at least|min(?:imum)?)\s+(.+)$/i.exec(text);
  if (atLeast) {
    const min = parseMoneyToken(atLeast[1]);
    if (!min.ok) return { ok: false };
    return { ok: true, min: min.value, max: null, period };
  }

  const parts = text.split(/\s*(?:–|—|−|\bto\b)\s*|\s*-\s*/i);
  if (parts.length > 2) return { ok: false };
  if (parts.length === 2) {
    const min = parseMoneyToken(parts[0]);
    const max = parseMoneyToken(parts[1]);
    if (!min.ok || !max.ok) return { ok: false };
    return { ok: true, min: min.value, max: max.value, period };
  }

  const only = parseMoneyToken(parts[0]);
  if (!only.ok) return { ok: false };
  return { ok: true, min: only.value, max: null, period };
}

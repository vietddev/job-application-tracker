export type SalaryParse =
  | { ok: true; min: number | null; max: number | null }
  | { ok: false };

const MAX_SALARY = 10_000_000;

function parseMoneyToken(raw: string) {
  let token = raw.trim().toLowerCase();
  if (!token) return null;
  token = token.replace(/[$€£¥]/g, "").replace(/[\s\u00a0]/g, "");
  if (!token) return null;

  let multiplier = 1;
  if (token.endsWith("k")) {
    multiplier = 1000;
    token = token.slice(0, -1);
  }
  if (!token) return null;

  if (/^\d{1,3}(\.\d{3})+$/.test(token)) {
    token = token.replace(/\./g, "");
  } else if (/^\d{1,3}(,\d{3})+$/.test(token)) {
    token = token.replace(/,/g, "");
  } else if (/^\d+\.00$/.test(token) || /^\d+,00$/.test(token)) {
    token = token.replace(/[.,]00$/, "");
  } else if (multiplier === 1000 && /^\d+([.,]\d)?$/.test(token)) {
    token = token.replace(",", ".");
  } else if (/[.,]/.test(token)) {
    return null;
  }

  if (!/^\d+(\.\d+)?$/.test(token)) return null;
  const value = Number(token) * multiplier;
  if (!Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) > 1e-6) return null;
  if (rounded > MAX_SALARY) return null;
  return rounded;
}

/** Parse a salary cell. An empty cell is a valid "no salary". */
export function parseSalaryRange(value: string): SalaryParse {
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, min: null, max: null };

  const upTo = /^(?:up to|under|at most|max(?:imum)?)\s+(.+)$/i.exec(trimmed);
  if (upTo) {
    const max = parseMoneyToken(upTo[1]);
    if (max == null) return { ok: false };
    return { ok: true, min: null, max };
  }

  const atLeast = /^(?:from|over|at least|min(?:imum)?)\s+(.+)$/i.exec(trimmed);
  if (atLeast) {
    const min = parseMoneyToken(atLeast[1]);
    if (min == null) return { ok: false };
    return { ok: true, min, max: null };
  }

  const parts = trimmed.split(/\s*(?:–|—|−|\bto\b)\s*|\s*-\s*/i);
  if (parts.length > 2) return { ok: false };
  if (parts.length === 2) {
    const min = parseMoneyToken(parts[0]);
    const max = parseMoneyToken(parts[1]);
    if (min == null || max == null) return { ok: false };
    return { ok: true, min, max };
  }

  const only = parseMoneyToken(parts[0]);
  if (only == null) return { ok: false };
  return { ok: true, min: only, max: null };
}

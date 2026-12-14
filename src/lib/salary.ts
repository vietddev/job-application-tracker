export const MAX_SALARY = 10_000_000;

/** Full-time hours in a year (40 × 43). Used only when comparing pay periods. */
export const HOURS_PER_YEAR = 1720;
export const MONTHS_PER_YEAR = 12;

export const SALARY_PERIODS = ["HOUR", "MONTH", "YEAR"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

export const SALARY_FORMAT_MESSAGE = "Enter a salary like 12.59, 3 500, or 45k";
export const SALARY_NEGATIVE_MESSAGE = "Salary can't be negative";
export const SALARY_RANGE_MESSAGE = "Salary is outside the supported range";
export const SALARY_ORDER_MESSAGE = "Salary max must be at least the minimum";
export const SALARY_PERIOD_MESSAGE = "Use one pay period for min and max";

const PERIOD_SUFFIX: Record<SalaryPeriod, string> = {
  HOUR: "/h",
  MONTH: "/mo",
  YEAR: "/yr",
};

export type MoneyParse =
  | { ok: true; value: number | null }
  | { ok: false; message: string };

type TokenParse =
  | { ok: true; value: number }
  | { ok: false; message: string };

export function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

/** Plain number for a Prisma Decimal (or a number already at the boundary). */
export function decimalToNumber(value: { toString(): string } | number | null | undefined) {
  if (value == null) return null;
  const parsed = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(parsed)) return null;
  return roundMoney(parsed);
}

/** Decimal text Prisma stores exactly, without a binary float detour. */
export function moneyToDecimalString(value: number | null) {
  if (value == null) return null;
  return roundMoney(value).toFixed(2);
}

export function formatMoneyInput(value: number) {
  const rounded = roundMoney(value);
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0$/, "");
}

export function toYearly(amount: number, period: SalaryPeriod) {
  if (period === "HOUR") return roundMoney(amount * HOURS_PER_YEAR);
  if (period === "MONTH") return roundMoney(amount * MONTHS_PER_YEAR);
  return roundMoney(amount);
}

/** Sort key. Missing salaries stay below every real amount. */
export function salarySortValue(
  min: number | null,
  max: number | null,
  period: SalaryPeriod,
) {
  const amount = min ?? max;
  if (amount == null) return -1;
  return toYearly(amount, period);
}

/**
 * One amount: `12.59`, `12,59`, `3 500`, `3,500`, `45k`, `€3000`, `3000 €`.
 * A comma with exactly 1–2 trailing digits is a decimal. A comma with 3 digits is thousands.
 * An empty field is a valid "no salary".
 */
export const PERIOD_TOKEN =
  /(?:per\s+hour|per\s+month|per\s+year|\/\s*hour|\/\s*month|\/\s*year|\/\s*kk|\/\s*mo|\/\s*yr|\/\s*h|\/\s*v)\b/gi;

export function classifyPeriod(match: string): SalaryPeriod {
  const token = match.toLowerCase().replace(/\s+/g, "");
  if (token === "/h" || token === "/hour" || token === "perhour") return "HOUR";
  if (token === "/kk" || token === "/mo" || token === "/month" || token === "permonth") return "MONTH";
  return "YEAR";
}

/** The pay period written into a salary field ("12.59€/h" -> HOUR), or null when there is none. */
export function salaryPeriodIn(raw: string): SalaryPeriod | null {
  const matches = raw.match(PERIOD_TOKEN);
  if (!matches || matches.length === 0) return null;
  const periods = new Set(matches.map(classifyPeriod));
  return periods.size === 1 ? [...periods][0] : null;
}

/** Same formats as the CSV importer, including a trailing period such as "/h" or "per month". */
export function parseMoneyInput(raw: string): MoneyParse {
  if (!raw.trim()) return { ok: true, value: null };
  const matches = raw.match(PERIOD_TOKEN) ?? [];
  if (new Set(matches.map(classifyPeriod)).size > 1) return { ok: false, message: SALARY_FORMAT_MESSAGE };
  return parseMoneyToken(raw.replace(PERIOD_TOKEN, " "));
}

export function parseMoneyToken(raw: string): TokenParse {
  let token = raw.trim().toLowerCase();
  if (!token) return { ok: false, message: SALARY_FORMAT_MESSAGE };

  token = token.replace(/[$€£¥]/g, "").replace(/[\s\u00a0\u202f\u2009]/g, "");
  if (!token) return { ok: false, message: SALARY_FORMAT_MESSAGE };
  if (token.startsWith("-")) return { ok: false, message: SALARY_NEGATIVE_MESSAGE };

  let multiplier = 1;
  if (token.endsWith("k")) {
    multiplier = 1000;
    token = token.slice(0, -1);
    if (!token) return { ok: false, message: SALARY_FORMAT_MESSAGE };
  }

  const parsed = parseLocalizedNumber(token);
  if (parsed == null) return { ok: false, message: SALARY_FORMAT_MESSAGE };

  const value = roundMoney(parsed * multiplier);
  if (!Number.isFinite(value)) return { ok: false, message: SALARY_FORMAT_MESSAGE };
  if (value < 0) return { ok: false, message: SALARY_NEGATIVE_MESSAGE };
  if (value > MAX_SALARY) return { ok: false, message: SALARY_RANGE_MESSAGE };
  return { ok: true, value };
}

/**
 * US `1,234.56` / `3,500`, European `1.234,56` / `90.000`,
 * decimal comma `12,59`, decimal dot `12.59`, or a plain integer.
 */
function parseLocalizedNumber(token: string) {
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(token)) {
    return Number(token.replace(/,/g, ""));
  }
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(token)) {
    return Number(token.replace(/\./g, "").replace(",", "."));
  }
  if (/^\d+,\d{1,2}$/.test(token)) {
    return Number(token.replace(",", "."));
  }
  if (/^\d+\.\d+$/.test(token)) return Number(token);
  if (/^\d+$/.test(token)) return Number(token);
  return null;
}

export function interpretSalaryFields(minRaw: string, maxRaw: string) {
  const minPeriod = salaryPeriodIn(minRaw);
  const maxPeriod = salaryPeriodIn(maxRaw);
  const conflict = minPeriod && maxPeriod && minPeriod !== maxPeriod;
  const min = parseMoneyInput(minRaw);
  const max = parseMoneyInput(maxRaw);
  const errors: { salaryMin?: string; salaryMax?: string } = {};
  if (!min.ok) errors.salaryMin = min.message;
  if (!max.ok) errors.salaryMax = max.message;
  if (conflict) {
    errors.salaryMax = SALARY_PERIOD_MESSAGE;
  } else if (min.ok && max.ok && min.value != null && max.value != null && max.value < min.value) {
    errors.salaryMax = SALARY_ORDER_MESSAGE;
  }
  return {
    period: conflict ? null : minPeriod ?? maxPeriod,
    min: min.ok ? min.value : null,
    max: max.ok ? max.value : null,
    errors,
  };
}

export function coerceMoney(value: unknown): MoneyParse {
  if (value == null) return { ok: true, value: null };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { ok: false, message: SALARY_FORMAT_MESSAGE };
    if (value < 0) return { ok: false, message: SALARY_NEGATIVE_MESSAGE };
    const rounded = roundMoney(value);
    if (rounded > MAX_SALARY) return { ok: false, message: SALARY_RANGE_MESSAGE };
    return { ok: true, value: rounded };
  }
  if (typeof value === "string") return parseMoneyInput(value);
  return { ok: false, message: SALARY_FORMAT_MESSAGE };
}

export function periodSuffix(period: SalaryPeriod) {
  return PERIOD_SUFFIX[period];
}

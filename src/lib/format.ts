import { periodSuffix, roundMoney, type SalaryPeriod } from "@/lib/salary";

export function formatDate(isoDate: string | null) {
  if (!isoDate) return "No date";
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatEuro(value: number) {
  const rounded = roundMoney(value);
  const cents = Math.round(Math.abs(rounded) * 100) % 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents === 0 ? 0 : 2,
    maximumFractionDigits: cents === 0 ? 0 : 2,
  }).format(rounded);
}

/** `€12.59/h`, `€3,200/mo`, `€45,000/yr`. A range keeps one period suffix. */
export function formatSalary(
  min: number | null,
  max: number | null,
  period: SalaryPeriod = "YEAR",
) {
  const suffix = periodSuffix(period);
  if (min != null && max != null && min !== max) {
    return `${formatEuro(min)}–${formatEuro(max)}${suffix}`;
  }
  if (min != null) return `${formatEuro(min)}${suffix}`;
  if (max != null) return `Up to ${formatEuro(max)}${suffix}`;
  return "—";
}

export function formatPercent(rate: number | null) {
  if (rate == null) return "—";
  return `${Math.round(rate * 100)}%`;
}

export function todayInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

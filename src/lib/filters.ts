import { formatMoneyInput, parseMoneyInput, toYearly, type SalaryPeriod } from "@/lib/salary";
import {
  EMPTY_FILTERS,
  STAGES,
  type Filters,
  type Stage,
  type ViewMode,
} from "@/lib/types";

export function salaryBounds(
  min: number | null,
  max: number | null,
): [number, number] | null {
  if (min == null && max == null) return null;
  if (min != null && max != null) return [Math.min(min, max), Math.max(min, max)];
  if (min != null) return [min, Number.MAX_SAFE_INTEGER];
  return [0, max as number];
}

/**
 * True when an application's salary range overlaps the filter, or when no salary filter is set.
 * Amounts are normalised to yearly first (hour × 1,720, month × 12). An empty filter period
 * treats the typed amounts as already yearly.
 */
export function salaryOverlaps(
  appMin: number | null,
  appMax: number | null,
  filterMin: number | null,
  filterMax: number | null,
  appPeriod: SalaryPeriod = "YEAR",
  filterPeriod: SalaryPeriod | "" = "",
) {
  if (filterMin == null && filterMax == null) return true;
  const filterAs: SalaryPeriod = filterPeriod === "" ? "YEAR" : filterPeriod;
  const app = salaryBounds(
    appMin == null ? null : toYearly(appMin, appPeriod),
    appMax == null ? null : toYearly(appMax, appPeriod),
  );
  if (!app) return false;
  const filter = salaryBounds(
    filterMin == null ? 0 : toYearly(filterMin, filterAs),
    filterMax == null ? Number.MAX_SAFE_INTEGER : toYearly(filterMax, filterAs),
  );
  if (!filter) return true;
  return app[1] >= filter[0] && app[0] <= filter[1];
}

function one(
  sp: Record<string, string | string[] | undefined>,
  key: string,
) {
  const value = sp[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function canonicalMoney(value: string) {
  const parsed = parseMoneyInput(value);
  if (!parsed.ok || parsed.value == null) return "";
  return formatMoneyInput(parsed.value);
}

function salaryPeriodParam(value: string): SalaryPeriod | "" {
  const upper = value.trim().toUpperCase();
  if (upper === "HOUR" || upper === "MONTH" || upper === "YEAR") return upper;
  return "";
}

export function parseFilters(
  sp: Record<string, string | string[] | undefined>,
): Filters {
  const stageRaw = one(sp, "stage");
  const stage = (STAGES as readonly string[]).includes(stageRaw)
    ? (stageRaw as Stage)
    : "";
  return {
    q: one(sp, "q").trim().slice(0, 120),
    stage,
    from: /^\d{4}-\d{2}-\d{2}$/.test(one(sp, "from")) ? one(sp, "from") : "",
    to: /^\d{4}-\d{2}-\d{2}$/.test(one(sp, "to")) ? one(sp, "to") : "",
    salaryMin: canonicalMoney(one(sp, "salaryMin")),
    salaryMax: canonicalMoney(one(sp, "salaryMax")),
    salaryPeriod: salaryPeriodParam(one(sp, "salaryPeriod")),
  };
}

export function parseView(
  sp: Record<string, string | string[] | undefined>,
): ViewMode {
  return one(sp, "view") === "table" ? "table" : "board";
}

export function hasActiveFilters(filters: Filters) {
  return (
    filters.q !== "" ||
    filters.stage !== "" ||
    filters.from !== "" ||
    filters.to !== "" ||
    filters.salaryMin !== "" ||
    filters.salaryMax !== ""
  );
}

function filterSearchParams(filters: Filters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.stage) params.set("stage", filters.stage);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.salaryMin) params.set("salaryMin", filters.salaryMin);
  if (filters.salaryMax) params.set("salaryMax", filters.salaryMax);
  if (filters.salaryPeriod) params.set("salaryPeriod", filters.salaryPeriod);
  return params;
}

export function applicationsHref(filters: Filters, view: ViewMode) {
  const params = filterSearchParams(filters);
  if (view === "table") params.set("view", "table");
  const query = params.toString();
  return query ? `/applications?${query}` : "/applications";
}

/** Download URL for the same filter set the applications page is showing. */
export function exportApplicationsHref(filters: Filters) {
  const query = filterSearchParams(filters).toString();
  return query ? `/api/applications/export?${query}` : "/api/applications/export";
}

export function filtersAreEmpty(filters: Filters) {
  return (
    filters.q === EMPTY_FILTERS.q &&
    filters.stage === EMPTY_FILTERS.stage &&
    filters.from === EMPTY_FILTERS.from &&
    filters.to === EMPTY_FILTERS.to &&
    filters.salaryMin === EMPTY_FILTERS.salaryMin &&
    filters.salaryMax === EMPTY_FILTERS.salaryMax &&
    filters.salaryPeriod === EMPTY_FILTERS.salaryPeriod
  );
}

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSalaryRange } from "@/lib/csv/parse-salary";
import { guessColumnMappings } from "@/lib/csv/guess-headers";
import { parseCsv } from "@/lib/csv/parse-csv";
import { buildImportRows, toApplicationInput } from "@/lib/csv/rows";
import { serializeApplicationsCsv, type CsvApplication } from "@/lib/csv/serialize";
import { formatSalary, todayInputValue } from "@/lib/format";
import { salaryOverlaps, parseFilters } from "@/lib/filters";
import {
  HOURS_PER_YEAR,
  MONTHS_PER_YEAR,
  SALARY_ORDER_MESSAGE,
  decimalToNumber,
  formatMoneyInput,
  interpretSalaryFields,
  moneyToDecimalString,
  parseMoneyInput,
  salarySortValue,
  toYearly,
} from "@/lib/salary";
import { applicationFormSchema, applicationSchema } from "@/lib/validators";

function money(raw: string) {
  const parsed = parseMoneyInput(raw);
  assert.equal(parsed.ok, true, raw);
  if (!parsed.ok) return null;
  return parsed.value;
}

describe("parseMoneyInput", () => {
  it("accepts decimals, Finnish commas, grouped thousands, k, and currency", () => {
    assert.equal(money("12.59"), 12.59);
    assert.equal(money("12,59"), 12.59);
    assert.equal(money("3 500"), 3500);
    assert.equal(money("3\u00a0500"), 3500);
    assert.equal(money("3,500"), 3500);
    assert.equal(money("45k"), 45000);
    assert.equal(money("45K"), 45000);
    assert.equal(money("€3000"), 3000);
    assert.equal(money("3000 €"), 3000);
    assert.equal(money("90000"), 90000);
    assert.equal(money(""), null);
    assert.equal(money("   "), null);
  });

  it("treats a trailing comma of 2 digits as a decimal and of 3 digits as thousands", () => {
    assert.equal(money("12,59"), 12.59);
    assert.equal(money("12,5"), 12.5);
    assert.equal(money("3500,50"), 3500.5);
    assert.equal(money("3,500"), 3500);
    assert.equal(money("12,500"), 12500);
    assert.equal(money("1,234.56"), 1234.56);
    assert.equal(money("1.234,56"), 1234.56);
    assert.equal(money("90.000"), 90000);
  });

  it("rejects text, negatives, and amounts above the supported range", () => {
    const nonsense = parseMoneyInput("a lot");
    const negative = parseMoneyInput("-12");
    assert.equal(nonsense.ok, false);
    assert.equal(negative.ok, false);
    if (!nonsense.ok) assert.match(nonsense.message, /12\.59/);
    if (!negative.ok) assert.match(negative.message, /negative/);
    const huge = parseMoneyInput("20000k");
    assert.equal(huge.ok, false);
    if (!huge.ok) assert.match(huge.message, /supported range/);
    assert.equal(money("10000000"), 10000000);
  });
});

describe("formatSalary", () => {
  it("renders euros with the pay period", () => {
    assert.equal(formatSalary(12.59, null, "HOUR"), "€12.59/h");
    assert.equal(formatSalary(3200, null, "MONTH"), "€3,200/mo");
    assert.equal(formatSalary(45000, null, "YEAR"), "€45,000/yr");
    assert.equal(formatSalary(12.59, 15, "HOUR"), "€12.59–€15/h");
    assert.equal(formatSalary(80000, 120000, "YEAR"), "€80,000–€120,000/yr");
    assert.equal(formatSalary(null, 150000, "YEAR"), "Up to €150,000/yr");
    assert.equal(formatSalary(null, null, "HOUR"), "—");
  });
});

describe("yearly normalisation", () => {
  it("scales hours by 1720 and months by 12, and only for sort and overlap", () => {
    assert.equal(HOURS_PER_YEAR, 1720);
    assert.equal(MONTHS_PER_YEAR, 12);
    assert.equal(toYearly(12.59, "HOUR"), 21654.8);
    assert.equal(toYearly(15, "HOUR"), 25800);
    assert.equal(toYearly(3200, "MONTH"), 38400);
    assert.equal(toYearly(45000, "YEAR"), 45000);

    assert.equal(salaryOverlaps(12.59, 15, 20000, 25000, "HOUR", ""), true);
    assert.equal(salaryOverlaps(12.59, 15, 30000, 40000, "HOUR", ""), false);
    assert.equal(salaryOverlaps(45000, null, 12, null, "YEAR", "HOUR"), true);
    assert.equal(salaryOverlaps(12.59, null, null, 10, "HOUR", "HOUR"), false);
    assert.equal(salaryOverlaps(100000, 140000, 130000, 160000), true);
    assert.equal(salaryOverlaps(null, null, null, null), true);

    const hourly = salarySortValue(12.59, null, "HOUR");
    const monthly = salarySortValue(3200, null, "MONTH");
    const yearly = salarySortValue(45000, null, "YEAR");
    assert.ok(hourly < monthly && monthly < yearly);
    assert.equal(salarySortValue(null, null, "YEAR"), -1);
    assert.equal(salarySortValue(null, 15, "HOUR"), 25800);
  });
});

describe("salary period parsing", () => {
  it("reads decimals, k, and hour, month, and year markers", () => {
    assert.deepEqual(parseSalaryRange("12.59/h"), { ok: true, min: 12.59, max: null, period: "HOUR" });
    assert.deepEqual(parseSalaryRange("12,59 per hour"), { ok: true, min: 12.59, max: null, period: "HOUR" });
    assert.deepEqual(parseSalaryRange("12.59-15/h"), { ok: true, min: 12.59, max: 15, period: "HOUR" });
    assert.deepEqual(parseSalaryRange("3200/kk"), { ok: true, min: 3200, max: null, period: "MONTH" });
    assert.deepEqual(parseSalaryRange("€3 200/mo"), { ok: true, min: 3200, max: null, period: "MONTH" });
    assert.deepEqual(parseSalaryRange("3200 per month"), { ok: true, min: 3200, max: null, period: "MONTH" });
    assert.deepEqual(parseSalaryRange("45000/v"), { ok: true, min: 45000, max: null, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("45k/yr"), { ok: true, min: 45000, max: null, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("45000 per year"), { ok: true, min: 45000, max: null, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("up to 15/h"), { ok: true, min: null, max: 15, period: "HOUR" });
    assert.equal(parseSalaryRange("12/h-40000/yr").ok, false);
    assert.equal(parseSalaryRange("a lot").ok, false);
  });
});

describe("application schema", () => {
  const base = {
    company: "Acme",
    role: "Engineer",
    jobUrl: "",
    dateApplied: "2024-03-05",
    notes: "",
    stage: "APPLIED" as const,
  };

  it("parses decimal strings and numbers, and defaults the period to yearly", () => {
    const parsed = applicationSchema.safeParse({
      ...base,
      salaryMin: "12,59",
      salaryMax: "15",
      salaryPeriod: "HOUR",
    });
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.equal(parsed.data.salaryMin, 12.59);
    assert.equal(parsed.data.salaryMax, 15);
    assert.equal(parsed.data.salaryPeriod, "HOUR");

    const yearly = applicationFormSchema.safeParse({
      ...base,
      salaryMin: 12.59,
      salaryMax: null,
      jobDescription: "",
      cvFileId: null,
    });
    assert.equal(yearly.success, true);
    if (!yearly.success) return;
    assert.equal(yearly.data.salaryMin, 12.59);
    assert.equal(yearly.data.salaryPeriod, "YEAR");
  });

  it("rejects competing periods and carries a single explicit period through the API", () => {
    const bad = { ...base, salaryMin: "12.59€/h", salaryMax: "15 €/kk" };
    assert.match(interpretSalaryFields(bad.salaryMin, bad.salaryMax).errors.salaryMax ?? "", /one pay period/);
    assert.equal(applicationFormSchema.safeParse(bad).success, false);
    assert.equal(applicationFormSchema.parse({ ...bad, salaryMax: "15" }).salaryPeriod, "HOUR");
    assert.equal(todayInputValue(new Date("2026-03-31T21:15:00Z")), "2026-04-01");
  });

  it("keeps max at or above min", () => {
    const parsed = applicationSchema.safeParse({
      ...base,
      salaryMin: "15",
      salaryMax: "12,59",
      salaryPeriod: "HOUR",
    });
    assert.equal(parsed.success, false);
    if (parsed.success) return;
    assert.equal(parsed.error.issues[0]?.message, SALARY_ORDER_MESSAGE);

    const fields = interpretSalaryFields("15", "12.59");
    assert.equal(fields.errors.salaryMax, SALARY_ORDER_MESSAGE);
    assert.equal(interpretSalaryFields("12.59", "").errors.salaryMax, undefined);
  });
});

describe("import and export round-trip", () => {
  it("writes the period onto the salary cell and reads it back", () => {
    const applications: CsvApplication[] = [
      {
        company: "Cafe",
        role: "Barista",
        jobUrl: null,
        dateApplied: "2024-05-01",
        salaryMin: 12.59,
        salaryMax: 15,
        salaryPeriod: "HOUR",
        notes: "",
        stage: "APPLIED",
        createdAt: "2024-05-01T08:00:00.000Z",
        updatedAt: "2024-05-02T08:00:00.000Z",
      },
      {
        company: "Shop",
        role: "Clerk",
        jobUrl: "https://example.com/jobs/clerk",
        dateApplied: "2024-06-01",
        salaryMin: 3200,
        salaryMax: null,
        salaryPeriod: "MONTH",
        notes: "Per month",
        stage: "WISHLIST",
        createdAt: "2024-06-01T08:00:00.000Z",
        updatedAt: "2024-06-01T08:00:00.000Z",
      },
      {
        company: "Harbor",
        role: "Engineer",
        jobUrl: null,
        dateApplied: "2024-07-01",
        salaryMin: null,
        salaryMax: 45000,
        salaryPeriod: "YEAR",
        notes: "",
        stage: "OFFER",
        createdAt: "2024-07-01T08:00:00.000Z",
        updatedAt: "2024-07-01T08:00:00.000Z",
      },
    ];

    const csv = serializeApplicationsCsv(applications);
    const parsed = parseCsv(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.csv.rows[0]?.[4], "12.59-15/h");
    assert.equal(parsed.csv.rows[1]?.[4], "3200/mo");
    assert.equal(parsed.csv.rows[2]?.[4], "up to 45000/yr");

    const rows = buildImportRows(parsed.csv.rows, guessColumnMappings(parsed.csv.headers), []);
    rows.forEach((row, index) => {
      const source = applications[index];
      const saved = toApplicationInput(row);
      assert.equal(saved.ok, true, JSON.stringify(row.issues));
      if (!saved.ok) return;
      assert.equal(saved.value.salaryMin, source.salaryMin);
      assert.equal(saved.value.salaryMax, source.salaryMax);
      assert.equal(saved.value.salaryPeriod, source.salaryPeriod);
    });
  });

  it("still reads an older yearly export that has no period suffix", () => {
    assert.deepEqual(parseSalaryRange("80000 - 120000"), {
      ok: true,
      min: 80000,
      max: 120000,
      period: "YEAR",
    });
  });
});

describe("filter query parsing", () => {
  it("canonicalises the same salary formats and keeps the period", () => {
    assert.deepEqual(
      parseFilters({
        salaryMin: "12,59",
        salaryMax: "45k",
        salaryPeriod: "hour",
      }),
      {
        q: "",
        stage: "",
        from: "",
        to: "",
        salaryMin: "12.59",
        salaryMax: "45000",
        salaryPeriod: "HOUR",
      },
    );
    assert.equal(parseFilters({ salaryMin: "3 500" }).salaryMin, "3500");
    assert.equal(parseFilters({ salaryMin: "€3000" }).salaryMin, "3000");
    assert.equal(parseFilters({ salaryMin: "3,500" }).salaryMin, "3500");
    assert.equal(parseFilters({ salaryMin: "3000 €" }).salaryMin, "3000");
    assert.equal(parseFilters({ salaryMin: "nope" }).salaryMin, "");
    assert.equal(parseFilters({ salaryPeriod: "week" }).salaryPeriod, "");
  });
});

describe("decimal boundary", () => {
  it("turns Prisma decimal text into a plain number and back into exact decimal text", () => {
    assert.equal(decimalToNumber({ toString: () => "12.59" }), 12.59);
    assert.equal(decimalToNumber({ toString: () => "150000.00" }), 150000);
    assert.equal(decimalToNumber(null), null);
    assert.equal(moneyToDecimalString(12.59), "12.59");
    assert.equal(moneyToDecimalString(45000), "45000.00");
    assert.equal(moneyToDecimalString(null), null);
    assert.equal(formatMoneyInput(12.59), "12.59");
    assert.equal(formatMoneyInput(45000), "45000");
  });
});

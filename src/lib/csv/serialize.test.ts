import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guessColumnMappings } from "@/lib/csv/guess-headers";
import { parseCsv } from "@/lib/csv/parse-csv";
import {
  exportFilename,
  serializeApplicationsCsv,
  type CsvApplication,
} from "@/lib/csv/serialize";
import { buildImportRows, toApplicationInput } from "@/lib/csv/rows";
import { exportApplicationsHref, parseFilters } from "@/lib/filters";
import type { Filters } from "@/lib/types";

function record(overrides: Partial<CsvApplication> & Pick<CsvApplication, "company" | "role" | "stage">): CsvApplication {
  return {
    jobUrl: null,
    dateApplied: "2024-03-05",
    salaryMin: null,
    salaryMax: null,
    salaryPeriod: "YEAR",
    notes: "",
    createdAt: "2024-03-05T10:00:00.000Z",
    updatedAt: "2024-03-06T11:30:00.000Z",
    ...overrides,
  };
}

describe("serializeApplicationsCsv", () => {
  it("starts with a UTF-8 BOM, uses CRLF, and quotes commas, quotes, and newlines", () => {
    const csv = serializeApplicationsCsv([
      record({
        company: 'Acme, "North"',
        role: "C++ Engineer",
        jobUrl: "https://jobs.example.com/acme",
        dateApplied: "2024-03-05",
        salaryMin: 80000,
        salaryMax: 120000,
        notes: 'He said "hello"\nSecond line, still notes',
        stage: "APPLIED",
      }),
    ]);

    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.match(csv, /\r\n/);
    assert.equal(
      csv.slice(1).split("\r\n")[0],
      "Company,Role,Job link,Date applied,Salary range,Stage,Notes,Estimated fit,Created,Updated",
    );

    const parsed = parseCsv(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.csv.delimiter, ",");
    assert.deepEqual(parsed.csv.rows[0].slice(0, 7), [
      'Acme, "North"',
      "C++ Engineer",
      "https://jobs.example.com/acme",
      "2024-03-05",
      "80000-120000/yr",
      "Applied",
      'He said "hello"\nSecond line, still notes',
    ]);
  });

  it("prefixes cells that start with =, +, -, or @ and leaves the same characters alone later in the cell", () => {
    const csv = serializeApplicationsCsv([
      record({
        company: '=HYPERLINK("http://evil.test")',
        role: "+A1",
        jobUrl: "-https://evil.test/job",
        notes: '@SUM(A1)\n=still quoted',
        stage: "WISHLIST",
      }),
      record({
        company: "Safe = equals",
        role: "C++ Engineer",
        notes: "email me at user@example.com",
        stage: "REJECTED",
      }),
    ]);

    const parsed = parseCsv(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    assert.equal(parsed.csv.rows[0][0], `'=HYPERLINK("http://evil.test")`);
    assert.equal(parsed.csv.rows[0][1], "'+A1");
    assert.equal(parsed.csv.rows[0][2], "'-https://evil.test/job");
    assert.equal(parsed.csv.rows[0][6], "'@SUM(A1)\n=still quoted");
    assert.equal(parsed.csv.rows[1][0], "Safe = equals");
    assert.equal(parsed.csv.rows[1][1], "C++ Engineer");
    assert.equal(parsed.csv.rows[1][6], "email me at user@example.com");

    const raw = csv.slice(1);
    assert.match(raw, /"'=HYPERLINK\(""http:\/\/evil\.test""\)"/);
    assert.match(raw, /,'\+A1,/);
    assert.match(raw, /"'@SUM\(A1\)\n=still quoted"/);
  });

  it("names the file with the UTC calendar date", () => {
    assert.equal(
      exportFilename(new Date("2026-12-05T23:30:00.000Z")),
      "harbor-applications-2026-12-05.csv",
    );
    assert.equal(
      exportFilename(new Date("2026-01-09T00:05:00.000Z")),
      "harbor-applications-2026-01-09.csv",
    );
  });

  it("round-trips through the importer mapping, including ignored Created and Updated columns", () => {
    const applications: CsvApplication[] = [
      record({
        company: 'Công ty "Nguyễn", Oy',
        role: "Kỹ sư",
        jobUrl: "https://example.com/jobs/nguyen",
        dateApplied: "2024-11-02",
        salaryMin: 45000,
        salaryMax: 62000,
        notes: 'Phỏng vấn:\n"Hyvä" keskustelu, kiitos',
        stage: "INTERVIEWING",
        createdAt: "2024-11-02T08:15:00.000Z",
        updatedAt: "2024-11-03T09:45:00.000Z",
      }),
      record({
        company: "Hämeenlinnan kaupunki",
        role: "Suunnittelija",
        jobUrl: null,
        dateApplied: "2024-01-15",
        salaryMin: 90000,
        salaryMax: null,
        notes: "Palkka neuvoteltavissa",
        stage: "OFFER",
      }),
      record({
        company: "Nordic",
        role: "Product Manager",
        jobUrl: "https://nordic.example/jobs/pm",
        dateApplied: "2024-06-01",
        salaryMin: null,
        salaryMax: 150000,
        notes: "",
        stage: "WISHLIST",
      }),
      record({
        company: "Acme",
        role: "C++ Engineer",
        dateApplied: "2024-02-02",
        notes: "Score was 2+2=4, then they paused",
        stage: "REJECTED",
      }),
      record({
        company: "Harbor Labs",
        role: "Designer",
        jobUrl: "https://harbor.example/roles/designer",
        dateApplied: "2024-07-20",
        salaryMin: 100000,
        salaryMax: 100000,
        notes: "Referral from Mai",
        stage: "APPLIED",
        matchScore: 78,
      }),
    ];

    const csv = serializeApplicationsCsv(applications);
    const parsed = parseCsv(csv);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const mappings = guessColumnMappings(parsed.csv.headers);
    assert.deepEqual(
      mappings.map((mapping) => [mapping.header, mapping.field]),
      [
        ["Company", "company"],
        ["Role", "role"],
        ["Job link", "jobUrl"],
        ["Date applied", "dateApplied"],
        ["Salary range", "salary"],
        ["Stage", "stage"],
        ["Notes", "notes"],
        ["Estimated fit", "ignore"],
        ["Created", "ignore"],
        ["Updated", "ignore"],
      ],
    );

    assert.equal(parsed.csv.rows[0]?.[7], "");
    assert.equal(parsed.csv.rows.at(-1)?.[7], "78");

    const rows = buildImportRows(parsed.csv.rows, mappings, []);
    assert.equal(rows.length, applications.length);

    rows.forEach((row, index) => {
      const source = applications[index];
      assert.equal(row.issues.length, 0, JSON.stringify(row.issues));
      const saved = toApplicationInput(row, "2024-12-05");
      assert.equal(saved.ok, true);
      if (!saved.ok) return;
      assert.equal(saved.value.company, source.company);
      assert.equal(saved.value.role, source.role);
      assert.equal(saved.value.jobUrl, source.jobUrl);
      assert.equal(saved.value.dateApplied, source.dateApplied);
      assert.equal(saved.value.salaryMin, source.salaryMin);
      assert.equal(saved.value.salaryMax, source.salaryMax);
      assert.equal(saved.value.salaryPeriod, source.salaryPeriod);
      assert.equal(saved.value.notes, source.notes);
      assert.equal(saved.value.stage, source.stage);
    });
  });
});

describe("exportApplicationsHref", () => {
  it("sends the same filter params the applications list uses, and omits view", () => {
    const filters: Filters = {
      q: "Nguyễn & co",
      stage: "INTERVIEWING",
      from: "2024-01-02",
      to: "2024-12-31",
      salaryMin: "80000",
      salaryMax: "120000",
      salaryPeriod: "",
    };
    const href = exportApplicationsHref(filters);
    const url = new URL(href, "http://localhost");
    assert.equal(url.pathname, "/api/applications/export");
    assert.equal(url.searchParams.get("view"), null);
    assert.deepEqual(parseFilters(Object.fromEntries(url.searchParams.entries())), filters);
    assert.equal(
      exportApplicationsHref({
        q: "",
        stage: "",
        from: "",
        to: "",
        salaryMin: "",
        salaryMax: "",
        salaryPeriod: "",
      }),
      "/api/applications/export",
    );
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findDuplicateFlags } from "@/lib/csv/duplicates";
import { guessColumnMappings } from "@/lib/csv/guess-headers";
import { mapStage } from "@/lib/csv/map-stage";
import { parseCsv } from "@/lib/csv/parse-csv";
import { interpretDate, parseFlexibleDate } from "@/lib/csv/parse-date";
import { parseSalaryRange } from "@/lib/csv/parse-salary";
import { buildImportRows, resolveImportPlan, toApplicationInput } from "@/lib/csv/rows";

describe("guessColumnMappings", () => {
  it("maps common header synonyms and ignores unknown columns", () => {
    const mappings = guessColumnMappings([
      "Employer",
      "Job Title",
      "Job Link",
      "Date Applied",
      "Compensation",
      "Comments",
      "Status",
      "Recruiter",
    ]);
    assert.deepEqual(
      mappings.map((mapping) => mapping.field),
      ["company", "role", "jobUrl", "dateApplied", "salary", "notes", "stage", "ignore"],
    );
  });

  it("accepts the documented synonyms, including job link rather than role", () => {
    const cases: [string, string][] = [
      ["Company", "company"],
      ["Organization", "company"],
      ["Organisation", "company"],
      ["Role", "role"],
      ["Title", "role"],
      ["Position", "role"],
      ["Job", "role"],
      ["Link", "jobUrl"],
      ["URL", "jobUrl"],
      ["Posting", "jobUrl"],
      ["Job Link", "jobUrl"],
      ["Date", "dateApplied"],
      ["Applied", "dateApplied"],
      ["Applied On", "dateApplied"],
      ["Salary", "salary"],
      ["Pay", "salary"],
      ["Salary Range", "salary"],
      ["Salary Min", "salaryMin"],
      ["Max Salary", "salaryMax"],
      ["Notes", "notes"],
      ["Stage", "stage"],
    ];
    for (const [header, field] of cases) {
      const [mapping] = guessColumnMappings([header]);
      assert.equal(mapping.field, field, header);
    }
  });

  it("keeps a single column when two headers want the same field", () => {
    const mappings = guessColumnMappings(["Company", "Employer", "Role"]);
    assert.deepEqual(
      mappings.map((mapping) => mapping.field),
      ["company", "ignore", "role"],
    );
  });
});

describe("mapStage", () => {
  it("maps synonyms without caring about case", () => {
    assert.equal(mapStage("Interview").stage, "INTERVIEWING");
    assert.equal(mapStage("interviewing").stage, "INTERVIEWING");
    assert.equal(mapStage("phone screen").stage, "INTERVIEWING");
    assert.equal(mapStage("Rejected").stage, "REJECTED");
    assert.equal(mapStage("declined").stage, "REJECTED");
    assert.equal(mapStage("offer declined").stage, "REJECTED");
    assert.equal(mapStage("Wishlist").stage, "WISHLIST");
    assert.equal(mapStage("saved").stage, "WISHLIST");
    assert.equal(mapStage("wish list").stage, "WISHLIST");
    assert.equal(mapStage("Offer").stage, "OFFER");
    assert.equal(mapStage("Applied").stage, "APPLIED");
  });

  it("defaults empty and unknown values to Applied", () => {
    assert.deepEqual(mapStage(""), { stage: "APPLIED", recognized: true });
    assert.deepEqual(mapStage("   "), { stage: "APPLIED", recognized: true });
    assert.deepEqual(mapStage("nope"), { stage: "APPLIED", recognized: false });
  });
});

describe("parseFlexibleDate", () => {
  it("parses ISO, Finnish, day-first, and month-name dates", () => {
    const expected = "2024-03-05";
    for (const value of [
      "2024-03-05",
      "2024-3-5",
      "2024-03-05T14:30:00Z",
      "2024/03/05",
      "5.3.2024",
      "05.03.2024",
      "5. 3. 2024",
      "5/3/2024",
      "05/03/2024",
      "5-3-2024",
      "March 5, 2024",
      "Mar 5 2024",
      "March 5th, 2024",
      "5 March 2024",
      "5th March 2024",
      "5 of March 2024",
    ]) {
      assert.equal(parseFlexibleDate(value), expected, value);
    }
    assert.equal(parseFlexibleDate("15.1.2024"), "2024-01-15");
    assert.equal(parseFlexibleDate("Sept 1, 2024"), "2024-09-01");
    assert.equal(parseFlexibleDate("29.2.2024"), "2024-02-29");
  });

  it("rejects impossible and empty dates", () => {
    for (const value of ["", "   ", "yesterday", "31.2.2024", "2024-02-31", "31/4/2024", "29.2.2023", "2024-13-01"]) {
      assert.equal(parseFlexibleDate(value), null, value);
    }
    assert.deepEqual(interpretDate(""), { iso: null, unparseable: false });
    assert.deepEqual(interpretDate("nope"), { iso: null, unparseable: true });
    assert.equal(interpretDate("5/3/2024").iso, "2024-03-05");
  });
});

describe("findDuplicateFlags", () => {
  const existing = [
    { id: "new", company: "Acme", role: "Engineer" },
    { id: "old", company: "acme", role: "engineer" },
  ];

  it("matches saved applications case-insensitively and keeps the first id", () => {
    const flags = findDuplicateFlags(
      [{ company: "  ACME ", role: " engineer" }],
      existing,
    );
    assert.deepEqual(flags[0], { kind: "existing", existingId: "new", canonicalIndex: 0 });
  });

  it("flags every row in a file-only duplicate group", () => {
    const flags = findDuplicateFlags(
      [
        { company: "Northwind", role: "Designer" },
        { company: "Other", role: "PM" },
        { company: "northwind", role: " designer " },
      ],
      [],
    );
    assert.equal(flags[0]?.kind, "file");
    assert.equal(flags[0]?.canonicalIndex, 0);
    assert.equal(flags[1], null);
    assert.equal(flags[2]?.kind, "file");
    assert.equal(flags[2]?.canonicalIndex, 0);
  });

  it("prefers a saved application over another row in the file", () => {
    const flags = findDuplicateFlags(
      [
        { company: "Acme", role: "Engineer" },
        { company: "Acme", role: "Engineer" },
      ],
      existing,
    );
    assert.equal(flags[0]?.kind, "existing");
    assert.equal(flags[1]?.kind, "existing");
    assert.equal(flags[1]?.existingId, "new");
  });

  it("does not treat blank company or role as duplicates of each other", () => {
    const flags = findDuplicateFlags(
      [
        { company: "", role: "" },
        { company: " ", role: " " },
        { company: "Acme", role: "" },
      ],
      [],
    );
    assert.deepEqual(flags, [null, null, null]);
  });
});

describe("parseCsv", () => {
  it("reads quoted commas, a BOM, semicolons, and CRLF", () => {
    const quoted = parseCsv('Company,Notes\n"Acme, Inc.","Hello, world"\n');
    assert.equal(quoted.ok, true);
    if (quoted.ok) {
      assert.deepEqual(quoted.csv.headers, ["Company", "Notes"]);
      assert.deepEqual(quoted.csv.rows, [["Acme, Inc.", "Hello, world"]]);
      assert.equal(quoted.csv.delimiter, ",");
    }

    const bom = parseCsv("\uFEFFCompany,Role\nAcme,Engineer\n");
    assert.equal(bom.ok, true);
    if (bom.ok) assert.deepEqual(bom.csv.rows, [["Acme", "Engineer"]]);

    const finnish = parseCsv('Company;Role;Notes\r\nAcme;Engineer;"Hello; world"\r\n');
    assert.equal(finnish.ok, true);
    if (finnish.ok) {
      assert.equal(finnish.csv.delimiter, ";");
      assert.deepEqual(finnish.csv.rows, [["Acme", "Engineer", "Hello; world"]]);
    }
  });
});

describe("parseSalaryRange", () => {
  it("reads ranges, thousands separators, and a single amount", () => {
    assert.deepEqual(parseSalaryRange("$80,000 - $120,000"), { ok: true, min: 80000, max: 120000, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("80k-100k"), { ok: true, min: 80000, max: 100000, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("€90.000 – €110.000"), { ok: true, min: 90000, max: 110000, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("90000"), { ok: true, min: 90000, max: null, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("up to 150000"), { ok: true, min: null, max: 150000, period: "YEAR" });
    assert.deepEqual(parseSalaryRange(""), { ok: true, min: null, max: null, period: "YEAR" });
    assert.deepEqual(parseSalaryRange("a lot"), { ok: false });
  });
});

describe("import plan", () => {
  it("flags unreadable rows and resolves duplicate choices", () => {
    const rows = buildImportRows(
      [
        ["Acme", "Engineer", "not-a-date", "lots"],
        ["Acme", "Engineer", "5.3.2024", "80k-100k"],
        ["", "Designer", "2024-01-02", ""],
      ],
      [
        { index: 0, header: "Company", field: "company" },
        { index: 1, header: "Role", field: "role" },
        { index: 2, header: "Applied", field: "dateApplied" },
        { index: 3, header: "Pay", field: "salary" },
      ],
      [{ id: "app_1", company: "Acme", role: "Engineer" }],
    );

    assert.equal(rows[0].duplicate?.kind, "existing");
    assert.equal(rows[0].duplicate?.existingId, "app_1");
    assert.equal(rows[0].issues.some((issue) => issue.field === "dateApplied"), true);
    assert.equal(rows[0].issues.some((issue) => issue.field === "salary"), true);
    assert.equal(rows[0].choice, "skip");
    assert.equal(rows[1].dateApplied, "2024-03-05");
    assert.equal(rows[1].duplicate?.existingId, "app_1");
    assert.equal(rows[1].choice, "skip");
    assert.equal(rows[2].issues.some((issue) => issue.field === "company"), true);

    const updating = rows.map((row, index) =>
      index === 1 ? { ...row, choice: "update" as const, choiceTouched: true } : row,
    );
    const plan = resolveImportPlan(updating);
    assert.equal(plan.ok, true);
    if (plan.ok) {
      assert.equal(plan.updated, 1);
      assert.equal(plan.imported, 0);
      assert.equal(plan.rows[1].action, "update");
      assert.equal(plan.rows[1].existingId, "app_1");
      const saved = toApplicationInput(plan.rows[1]);
      assert.equal(saved.ok, true);
      if (saved.ok) {
        assert.equal(saved.value.dateApplied, "2024-03-05");
        assert.equal(saved.value.salaryMin, 80000);
        assert.equal(saved.value.salaryMax, 100000);
        assert.equal(saved.value.stage, "APPLIED");
      }
    }
  });

  it("lets a later file row replace the earlier copy", () => {
    const rows = buildImportRows(
      [
        ["Northwind", "Designer", "2024-01-01", ""],
        ["Northwind", "Designer", "2024-02-02", "100000"],
      ],
      [
        { index: 0, header: "Company", field: "company" },
        { index: 1, header: "Role", field: "role" },
        { index: 2, header: "Date", field: "dateApplied" },
        { index: 3, header: "Salary", field: "salary" },
      ],
      [],
    );
    assert.equal(rows[0].choice, "import");
    assert.equal(rows[1].choice, "skip");
    const plan = resolveImportPlan(
      rows.map((row, index) =>
        index === 1 ? { ...row, choice: "update" as const, choiceTouched: true } : row,
      ),
    );
    assert.equal(plan.ok, true);
    if (plan.ok) {
      assert.equal(plan.imported, 1);
      assert.equal(plan.skipped, 1);
      assert.equal(plan.rows[0].dateApplied, "2024-02-02");
      assert.equal(plan.rows[0].salary, "100000");
      assert.equal(plan.rows[1].action, "skip");
    }
  });
});

describe("import defaults", () => {
  const headers = ["Company", "Role", "Date applied", "Status", "Notes"];
  const mappings = guessColumnMappings(headers);

  it("keeps an empty date empty instead of stamping today", () => {
    const rows = buildImportRows([["Acme", "Cleaner", "", "Wishlist", ""]], mappings, []);
    assert.equal(rows[0].dateApplied, "");
    const saved = toApplicationInput(rows[0]);
    assert.equal(saved.ok, true);
    if (saved.ok) assert.equal(saved.value.dateApplied, null);
  });

  it("imports same company and role at different locations, but still skips exact repeats", () => {
    const rows = buildImportRows(
      [
        ["Hesburger", "Crew", "", "Applied", "Kannelmäki"],
        ["Hesburger", "Crew", "", "Applied", "Kamppi"],
        ["Hesburger", "Crew", "", "Applied", "Kamppi"],
      ],
      mappings,
      [],
    );
    assert.deepEqual(
      rows.map((row) => row.choice),
      ["import", "import", "skip"],
    );
  });

  it("still skips a row that is already in the tracker", () => {
    const rows = buildImportRows([["Acme", "Cleaner", "", "Applied", "Espoo"]], mappings, [
      { id: "a1", company: "Acme", role: "Cleaner" },
    ]);
    assert.equal(rows[0].choice, "skip");
  });
});

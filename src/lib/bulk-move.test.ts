import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { beforeDate, bulkMoveSchema, daysBefore, matchesMove } from "@/lib/bulk-move";
import { todayInputValue } from "@/lib/format";

describe("bulk moves by applied date", () => {
  it("uses Helsinki calendar days across midnight, daylight saving and leap years", () => {
    const today = todayInputValue(new Date("2026-03-29T21:15:00Z"));
    assert.equal(today, "2026-03-30");
    assert.equal(beforeDate(30, today), "2026-02-28");
    assert.equal(daysBefore("2026-02-28", today), "30");
    assert.equal(beforeDate(1, "2024-03-01"), "2024-02-29");
    assert.equal(beforeDate(30, "2026-01-02"), "2025-12-03");
    assert.equal(beforeDate(-1), "");
    assert.equal(beforeDate(0.5), "");
    assert.equal(daysBefore("2026-02-30", today), "");
  });

  it("selects only strictly older dated applications and skips the destination", () => {
    const cutoff = beforeDate(30, "2026-12-16");
    const app = { stage: "APPLIED" as const, dateApplied: "2026-11-15" };
    assert(matchesMove(app, "APPLIED", "REJECTED", cutoff));
    for (const dateApplied of [null, "2026-11-16", "2026-11-17"]) {
      assert(!matchesMove({ ...app, dateApplied }, "APPLIED", "REJECTED", cutoff));
    }
    assert(!matchesMove({ ...app, stage: "INTERVIEWING" }, "APPLIED", "REJECTED", cutoff));
    assert(!matchesMove({ ...app, stage: "REJECTED" }, "ALL", "REJECTED", cutoff));
    assert(matchesMove({ ...app, stage: "INTERVIEWING" }, "ALL", "REJECTED", cutoff));
  });

  it("rejects duplicate IDs, empty batches, bad snapshots and invalid cutoffs", () => {
    const change = { id: "one", from: "APPLIED", to: "REJECTED", updatedAt: "2024-01-01T01:00:00.000Z" };
    const valid = { before: "2024-01-01", changes: [change] };
    assert(bulkMoveSchema.safeParse(valid).success);
    for (const changes of [[], [change, change], [{ ...change, to: "APPLIED" }],
      [{ ...change, from: "NEW" }], [{ ...change, updatedAt: "wrong" }]]) {
      assert(!bulkMoveSchema.safeParse({ ...valid, changes }).success);
    }
    for (const before of ["", "2023-02-29", "9999-12-31"]) {
      assert(!bulkMoveSchema.safeParse({ ...valid, before }).success);
    }
  });
});

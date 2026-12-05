import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dailyAiLimit, nextUsage, utcDay, DEFAULT_DAILY_AI_LIMIT } from "@/lib/ai/rate-limit";
import { normalizeRewrite, scrubInventedFigures } from "@/lib/ai/scrub";

describe("AI rate limit", () => {
  it("defaults to 30 calls per day", () => {
    assert.equal(DEFAULT_DAILY_AI_LIMIT, 30);
    assert.equal(dailyAiLimit(undefined), 30);
    assert.equal(dailyAiLimit(""), 30);
    assert.equal(dailyAiLimit("0"), 30);
    assert.equal(dailyAiLimit("3.5"), 30);
    assert.equal(dailyAiLimit("nope"), 30);
    assert.equal(dailyAiLimit("12"), 12);
  });

  it("allows a call only while the counter is under the limit", () => {
    assert.deepEqual(nextUsage(0, 30), { allowed: true, count: 1 });
    assert.deepEqual(nextUsage(29, 30), { allowed: true, count: 30 });
    assert.deepEqual(nextUsage(30, 30), { allowed: false, count: 30 });
    assert.deepEqual(nextUsage(2, 2), { allowed: false, count: 2 });
  });

  it("buckets usage by UTC day", () => {
    const morning = utcDay(new Date("2026-12-05T01:30:00.000Z"));
    const evening = utcDay(new Date("2026-12-05T23:59:00.000Z"));
    const next = utcDay(new Date("2026-12-06T00:00:00.000Z"));
    assert.equal(morning.toISOString(), "2026-12-05T00:00:00.000Z");
    assert.equal(evening.toISOString(), morning.toISOString());
    assert.notEqual(next.toISOString(), morning.toISOString());
  });
});

describe("rewrite figure scrubbing", () => {
  it("keeps numbers from the original and placeholders the rest", () => {
    const original = "Designed a system used by 4 squads.";
    assert.equal(
      scrubInventedFigures(original, "Designed a system used by 4 squads and raised activation 27%."),
      "Designed a system used by 4 squads and raised activation [X%].",
    );
    const rewritten = normalizeRewrite(original, "led the rollout and saved $12,000");
    assert.match(rewritten, /^Led /);
    assert.equal(rewritten.includes("12"), false);
    assert.match(rewritten, /\[X\]/);
  });
});

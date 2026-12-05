import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  authorizeResumeExport,
  authorizeResumeLink,
  readOwnedResume,
} from "@/lib/resume/access";

const own = { id: "resume-a", userId: "user-a", name: "Mine" };
const other = { id: "resume-b", userId: "user-b", name: "Theirs" };

describe("resume isolation", () => {
  it("refuses to read another user's resume", () => {
    assert.equal(readOwnedResume("user-a", other), null);
    assert.equal(readOwnedResume("user-a", null), null);
    assert.equal(readOwnedResume("user-a", undefined), null);
    assert.equal(readOwnedResume("user-a", own)?.id, "resume-a");
  });

  it("refuses to export another user's resume", () => {
    assert.equal(authorizeResumeExport("user-a", other), null);
    assert.equal(authorizeResumeExport("user-b", own), null);
    assert.equal(authorizeResumeExport("user-a", null), null);
    assert.equal(authorizeResumeExport("user-a", own)?.name, "Mine");
  });

  it("refuses to link another user's resume and allows an unlink", () => {
    const stolen = authorizeResumeLink("user-a", other.id, other);
    assert.deepEqual(stolen, { ok: false, reason: "not_found" });

    const missing = authorizeResumeLink("user-a", "resume-a", null);
    assert.deepEqual(missing, { ok: false, reason: "not_found" });

    const mismatched = authorizeResumeLink("user-a", "resume-a", { id: "other-id", userId: "user-a" });
    assert.deepEqual(mismatched, { ok: false, reason: "not_found" });

    const linked = authorizeResumeLink("user-a", own.id, own);
    assert.deepEqual(linked, { ok: true, resumeId: "resume-a" });

    assert.deepEqual(authorizeResumeLink("user-a", null, null), { ok: true, resumeId: null });
    assert.deepEqual(authorizeResumeLink("user-a", "", other), { ok: true, resumeId: null });
  });
});

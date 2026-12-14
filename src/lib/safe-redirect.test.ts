import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { safeRedirectPath } from "@/lib/safe-redirect";

describe("safeRedirectPath", () => {
  it("keeps same-origin relative paths", () => {
    assert.equal(safeRedirectPath("/applications"), "/applications");
    assert.equal(safeRedirectPath("/applications?stage=APPLIED#top"), "/applications?stage=APPLIED#top");
    assert.equal(safeRedirectPath(["/cv", "/x"]), "/cv");
  });

  it("sends anything that could leave the site to the dashboard", () => {
    for (const value of [
      undefined,
      "",
      "/\\example.com",
      "\\\\example.com",
      "//example.com",
      "/applications/..//example.com",
      "https://example.com",
      "/\texample.com",
      "/%5Cexample.com".replace("%5C", "\\"),
      "javascript:alert(1)",
      "/login",
      "/login?next=/dashboard",
      "example.com",
    ]) {
      assert.equal(safeRedirectPath(value), "/dashboard", String(value));
    }
  });
});

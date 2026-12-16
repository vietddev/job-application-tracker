import { readFileSync } from "node:fs";

const base = process.env.APP_URL ?? "http://127.0.0.1:43123";
const stamp = Date.now();

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, { method = "GET", cookie, body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const setCookie = response.headers.getSetCookie?.() ?? [];
  const session = setCookie.find((line) => line.startsWith("harbor_session="));
  const nextCookie = session ? session.split(";")[0] : cookie ?? null;
  const text = await response.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { status: response.status, json, cookie: nextCookie, text };
}

const emailA = `http-a-${stamp}@example.test`;
const emailB = `http-b-${stamp}@example.test`;

const returnPath = "/applications?view=table&q=Sun%20Cafe";
const redirect = await fetch(base + returnPath, { redirect: "manual" });
const loginUrl = new URL(redirect.headers.get("location"), base);
assert(loginUrl.pathname === "/login", "missing login redirect");
const next = new URL(loginUrl.searchParams.get("next"), base);
assert(next.pathname === "/applications" && next.searchParams.get("view") === "table" &&
  next.searchParams.get("q") === "Sun Cafe", "table view and filters should survive login");
assert(!loginUrl.searchParams.has("q"), "filters should only appear inside the return path");

const signupA = await request("/api/auth/signup", {
  method: "POST",
  body: { name: "HTTP A", email: emailA, password: "harbor-demo", confirmPassword: "harbor-demo" },
});
assert(signupA.status === 200, `signup A failed: ${signupA.status} ${signupA.text}`);
assert(signupA.cookie, "signup A did not set a session cookie");
assert(!JSON.stringify(signupA.json).includes("passwordHash"), "signup leaked password hash");

const signupB = await request("/api/auth/signup", {
  method: "POST",
  body: { name: "HTTP B", email: emailB, password: "harbor-demo", confirmPassword: "harbor-demo" },
});
assert(signupB.status === 200 && signupB.cookie, "signup B failed");

const badLogin = await request("/api/auth/login", {
  method: "POST",
  body: { email: emailA, password: "not-the-password" },
});
assert(badLogin.status === 401, "bad password should be 401");

const anon = await request("/api/applications");
assert(anon.status === 401, "anonymous list should be 401");

const created = await request("/api/applications", {
  method: "POST",
  cookie: signupA.cookie,
  body: {
    company: "Secret Co",
    role: "Staff Designer",
    jobUrl: "https://example.com/jobs/1",
    dateApplied: "2026-04-02",
    salaryMin: 150000,
    salaryMax: 180000,
    notes: "do not share",
    stage: "APPLIED",
  },
});
assert(created.status === 201, `create failed: ${created.status} ${created.text}`);
const appId = created.json.application.id;

const bulkPath = "/api/applications/bulk-move";
const bulkBody = {
  before: "2026-04-03",
  changes: [{ id: appId, from: "APPLIED", to: "REJECTED", updatedAt: created.json.application.updatedAt }],
};
const moveBatch = (cookie, body) => request(bulkPath, { method: "POST", cookie, body });
assert((await moveBatch(null, bulkBody)).status === 401, "anonymous bulk move");
assert((await moveBatch(signupB.cookie, bulkBody)).status === 409, "foreign application moved");
assert((await moveBatch(signupA.cookie, { ...bulkBody, before: "2026-04-02" })).status === 409, "cutoff must be exclusive");
const stale = { ...bulkBody.changes[0], id: "gone", to: "OFFER" };
const overlap = await moveBatch(signupA.cookie, { ...bulkBody, changes: [...bulkBody.changes, stale] });
assert(overlap.status === 409, "stale batch accepted");
const batch = await moveBatch(signupA.cookie, bulkBody);
assert(batch.status === 200 && batch.json.moved === 1, "failed to roll back earlier batch or apply fresh batch");
assert((await moveBatch(signupA.cookie, bulkBody)).status === 409, "replayed stale bulk move");
assert((await moveBatch(signupA.cookie, batch.json.undo)).status === 200, "bulk undo failed");
assert((await moveBatch(signupA.cookie, bulkBody)).status === 409, "ignored stale version after undo");

const stolenList = await request("/api/applications", { cookie: signupB.cookie });
assert(stolenList.status === 200, "user B list failed");
assert(
  !stolenList.json.applications.some((item) => item.id === appId),
  "user B can see user A's application",
);

const stolenPatch = await request(`/api/applications/${appId}`, {
  method: "PATCH",
  cookie: signupB.cookie,
  body: { stage: "OFFER" },
});
assert(stolenPatch.status === 404, `cross-user stage change should 404, got ${stolenPatch.status}`);

const stolenEdit = await request(`/api/applications/${appId}`, {
  method: "PATCH",
  cookie: signupB.cookie,
  body: {
    company: "Hijacked",
    role: "Staff Designer",
    jobUrl: "",
    dateApplied: "2026-04-02",
    salaryMin: null,
    salaryMax: null,
    notes: "nope",
    stage: "REJECTED",
  },
});
assert(stolenEdit.status === 404, "cross-user edit should 404");

const stolenDelete = await request(`/api/applications/${appId}`, {
  method: "DELETE",
  cookie: signupB.cookie,
});
assert(stolenDelete.status === 404, "cross-user delete should 404");

const ownerList = await request("/api/applications", { cookie: signupA.cookie });
const owned = ownerList.json.applications.find((item) => item.id === appId);
assert(owned && owned.stage === "APPLIED" && owned.company === "Secret Co", "owner record was mutated");

const moved = await request(`/api/applications/${appId}`, {
  method: "PATCH",
  cookie: signupA.cookie,
  body: { stage: "INTERVIEWING" },
});
assert(moved.status === 200 && moved.json.application.stage === "INTERVIEWING", "owner stage change failed");

// The last type choice must also govern checks started during the change.
const form = new FormData();
const fixture = readFileSync(new URL("../src/lib/cv/fixtures/text-cv.pdf", import.meta.url));
form.set("file", new Blob([fixture]), "fixture.pdf");
form.set("cvType", "TECH");
const uploaded = await fetch(base + "/api/cv", { method: "POST", headers: { cookie: signupA.cookie }, body: form });
assert(uploaded.status === 201, "fixture upload failed");
const cvPath = "/api/cv/" + (await uploaded.json()).cv.id;
const posting = { method: "POST", cookie: signupA.cookie, body: { jobDescription: "Python required." } };
const first = await request(cvPath + "/score", posting);
assert(first.json?.check?.details.weights.keywords === 50, "initial Tech check failed");
const [changed, createdCheck, rerun] = await Promise.all([
  request(cvPath, { method: "PATCH", cookie: signupA.cookie, body: { cvType: "REGULAR" } }),
  request(cvPath + "/score", posting),
  request("/api/job-checks/" + first.json.check.id + "/rerun", { method: "POST", cookie: signupA.cookie }),
]);
assert([changed, createdCheck, rerun].every((r) => r.status === 200), "concurrent check or type change failed");
for (const result of [first, createdCheck]) {
  const saved = await request("/api/job-checks/" + result.json.check.id, { cookie: signupA.cookie });
  assert(saved.json?.check?.details.weights.keywords === 100, "stale Tech score survived Regular switch");
}
const edit = { company: "Secret Co", role: "Staff Designer", jobUrl: "", stage: "APPLIED", dateApplied: "", notes: "" };
const linked = await request("/api/applications/" + appId, {
  method: "PATCH", cookie: signupA.cookie,
  body: { ...edit, salaryMin: null, salaryMax: null, cvFileId: first.json.check.cvFileId, jobDescription: posting.body.jobDescription },
});
assert(linked.status === 200, "linking fixture to application failed");
const matched = await request("/api/applications/" + appId + "/match", { method: "POST", cookie: signupA.cookie });
assert(matched.json?.application?.matchScore != null, "application score missing");
for (const role of [edit.role, "New role"]) {
  const row = { ...edit, role, index: 0, action: "update", existingId: appId, salary: "", notes: "Updated" };
  const imported = await request("/api/applications/import", { method: "POST", cookie: signupA.cookie, body: { rows: [row] } });
  assert(imported.json?.updated === 1, "CSV edit failed");
  const list = await request("/api/applications", { cookie: signupA.cookie });
  const app = list.json.applications.find((a) => a.id === appId);
  assert(app.cvFileId === first.json.check.cvFileId && app.jobDescription === posting.body.jobDescription, "CSV edit lost link");
  assert(role === edit.role ? app.matchScore === matched.json.application.matchScore :
    app.matchScore === null && app.matchCheckedAt === null && app.matchDetails === null, "CSV edit kept the wrong score");
}
assert((await request(cvPath, { method: "DELETE", cookie: signupA.cookie })).status === 204, "fixture cleanup failed");

const removed = await request(`/api/applications/${appId}`, {
  method: "DELETE",
  cookie: signupA.cookie,
});
assert(removed.status === 204, "owner delete failed");

const demo = await request("/api/auth/login", {
  method: "POST",
  body: { email: "demo@harbor.dev", password: "harbor-demo" },
});
const sam = await request("/api/auth/login", {
  method: "POST",
  body: { email: "sam@harbor.dev", password: "harbor-demo" },
});
if (demo.status === 200 && sam.status === 200) {
  const demoApps = await request("/api/applications", { cookie: demo.cookie });
  const samApps = await request("/api/applications", { cookie: sam.cookie });
  assert(
    demoApps.json.applications.some((item) => item.role === "Brand Designer"),
    "demo account missing seeded Brand Designer role",
  );
  assert(
    !demoApps.json.applications.some((item) => item.role === "Systems Engineer"),
    "demo account can see Sam's Systems Engineer role",
  );
  assert(
    samApps.json.applications.some((item) => item.role === "Systems Engineer"),
    "sam account missing seeded Systems Engineer role",
  );
  assert(
    !samApps.json.applications.some((item) => item.role === "Brand Designer"),
    "sam account can see Maya's Brand Designer role",
  );
}

console.log("HTTP auth, isolation, atomic bulk move and undo checks passed.");

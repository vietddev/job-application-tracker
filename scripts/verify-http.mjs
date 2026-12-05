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

const signupA = await request("/api/auth/signup", {
  method: "POST",
  body: { name: "HTTP A", email: emailA, password: "harbor-demo" },
});
assert(signupA.status === 200, `signup A failed: ${signupA.status} ${signupA.text}`);
assert(signupA.cookie, "signup A did not set a session cookie");
assert(!JSON.stringify(signupA.json).includes("passwordHash"), "signup leaked password hash");

const signupB = await request("/api/auth/signup", {
  method: "POST",
  body: { name: "HTTP B", email: emailB, password: "harbor-demo" },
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

console.log("HTTP auth and isolation checks passed.");

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
  updateApplicationStage,
} from "../src/lib/applications";
import { consumeAiCall } from "../src/lib/ai/rate-limit";
import { ResumeAccessError } from "../src/lib/resume/access";
import {
  createResume,
  deleteResume,
  duplicateResume,
  getResume,
  getResumeForExport,
  listResumes,
  updateResume,
} from "../src/lib/resumes";
import { salaryOverlaps } from "../src/lib/filters";
import { EMPTY_FILTERS } from "../src/lib/types";
import { hashToken } from "../src/lib/tokens";

const prisma = new PrismaClient();

function sample(company: string) {
  return {
    company,
    role: "Product Designer",
    jobUrl: null,
    dateApplied: "2026-03-15",
    salaryMin: 100000,
    salaryMax: 140000,
    salaryPeriod: "YEAR" as const,
    notes: "private",
    stage: "APPLIED" as const,
  };
}

async function main() {
  assert.equal(salaryOverlaps(100000, 140000, 130000, 160000), true);
  assert.equal(salaryOverlaps(100000, 120000, 150000, 180000), false);
  assert.equal(salaryOverlaps(null, null, 100000, null), false);
  assert.equal(salaryOverlaps(90000, null, null, 80000), false);
  assert.equal(salaryOverlaps(90000, null, null, 100000), true);
  assert.equal(salaryOverlaps(null, null, null, null), true);

  const stamp = randomUUID();
  const passwordHash = await bcrypt.hash("correct-horse", 12);
  assert.notEqual(passwordHash, "correct-horse");
  assert.equal(await bcrypt.compare("correct-horse", passwordHash), true);
  assert.equal(await bcrypt.compare("wrong-password", passwordHash), false);

  const token = "raw-session-token";
  assert.notEqual(hashToken(token), token);
  assert.equal(hashToken(token), hashToken(token));

  const userA = await prisma.user.create({
    data: { email: `iso-a-${stamp}@example.test`, name: "Iso A", passwordHash },
  });
  const userB = await prisma.user.create({
    data: { email: `iso-b-${stamp}@example.test`, name: "Iso B", passwordHash },
  });

  try {
    const appA = await createApplication(userA.id, sample("Only A"));
    const appB = await createApplication(userB.id, sample("Only B"));

    const listA = await listApplications(userA.id, EMPTY_FILTERS);
    const listB = await listApplications(userB.id, EMPTY_FILTERS);
    assert.deepEqual(listA.map((item) => item.company), ["Only A"]);
    assert.deepEqual(listB.map((item) => item.company), ["Only B"]);

    const hourly = await createApplication(userA.id, {
      ...sample("Hourly"),
      salaryMin: 12.59,
      salaryMax: 15,
      salaryPeriod: "HOUR",
    });
    assert.equal(hourly.salaryMin, 12.59);
    assert.equal(hourly.salaryMax, 15);
    assert.equal(hourly.salaryPeriod, "HOUR");
    const hourlyBand = await listApplications(userA.id, {
      ...EMPTY_FILTERS,
      salaryMin: "12",
      salaryMax: "16",
      salaryPeriod: "HOUR",
    });
    assert.ok(hourlyBand.some((item) => item.id === hourly.id));
    assert.equal(hourlyBand.some((item) => item.id === appA.id), false);
    const yearlyBand = await listApplications(userA.id, {
      ...EMPTY_FILTERS,
      salaryMin: "20000",
      salaryMax: "26000",
    });
    assert.ok(yearlyBand.some((item) => item.id === hourly.id));

    const stolen = await updateApplicationStage(userB.id, appA.id, "OFFER");
    assert.equal(stolen, null);
    const edited = await updateApplication(userB.id, appA.id, {
      ...sample("Hijacked"),
      stage: "REJECTED",
    });
    assert.equal(edited, null);
    const removed = await deleteApplication(userB.id, appA.id);
    assert.equal(removed, false);

    const still = await prisma.application.findUnique({ where: { id: appA.id } });
    assert.ok(still);
    assert.equal(still.userId, userA.id);
    assert.equal(still.company, "Only A");
    assert.equal(still.stage, "APPLIED");
    assert.equal(still.notes, "private");

    const createdA = await createResume(userA.id, "A resume");
    const createdB = await createResume(userB.id, "B resume");
    assert.equal(createdA.ok && createdB.ok, true);
    if (!createdA.ok || !createdB.ok) throw new Error("resume seed failed");

    assert.equal(await getResume(userB.id, createdA.resume.id), null);
    assert.equal(await getResumeForExport(userB.id, createdA.resume.id), null);
    assert.equal((await updateResume(userB.id, createdA.resume.id, { name: "Stolen" })).ok, false);
    assert.equal(await deleteResume(userB.id, createdA.resume.id), false);
    assert.equal(await duplicateResume(userB.id, createdA.resume.id), null);
    assert.deepEqual(
      (await listResumes(userB.id)).map((resume) => resume.name),
      ["B resume"],
    );
    assert.equal((await getResume(userA.id, createdA.resume.id))?.name, "A resume");
    assert.equal((await getResumeForExport(userA.id, createdA.resume.id))?.name, "A resume");

    await assert.rejects(
      () =>
        updateApplication(userB.id, appB.id, sample("Only B"), {
          jobDescription: "Design systems and Figma",
          resumeId: createdA.resume.id,
        }),
      (error: unknown) => error instanceof ResumeAccessError,
    );
    const unlinked = await prisma.application.findUnique({ where: { id: appB.id } });
    assert.equal(unlinked?.resumeId, null);
    assert.equal(unlinked?.jobDescription, null);

    const linked = await updateApplication(userA.id, appA.id, sample("Only A"), {
      jobDescription: "Product design and Figma",
      resumeId: createdA.resume.id,
    });
    assert.equal(linked?.resumeId, createdA.resume.id);

    const first = await consumeAiCall(userA.id, { limit: 2 });
    const second = await consumeAiCall(userA.id, { limit: 2 });
    const third = await consumeAiCall(userA.id, { limit: 2 });
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(third.ok, false);
    const otherUser = await consumeAiCall(userB.id, { limit: 2 });
    assert.equal(otherUser.ok, true);
    if (otherUser.ok) assert.equal(otherUser.remaining, 1);

    const moved = await updateApplicationStage(userA.id, appA.id, "INTERVIEWING");
    assert.equal(moved?.stage, "INTERVIEWING");
    const deleted = await deleteApplication(userA.id, appA.id);
    assert.equal(deleted, true);
    assert.equal(await prisma.application.findUnique({ where: { id: appA.id } }), null);
    assert.ok(await prisma.application.findUnique({ where: { id: appB.id } }));

    const searched = await listApplications(userB.id, {
      ...EMPTY_FILTERS,
      q: "only a",
    });
    assert.equal(searched.length, 0);
  } finally {
    await prisma.user.deleteMany({
      where: { email: { in: [`iso-a-${stamp}@example.test`, `iso-b-${stamp}@example.test`] } },
    });
  }

  console.log("Isolation checks passed.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

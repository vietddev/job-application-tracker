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

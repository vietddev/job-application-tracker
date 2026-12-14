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
import { parseMatchDetails } from "../src/lib/cv/job-match";
import { CvAccessError } from "../src/lib/cv/access";
import { createCvFromText, setCvType, deleteCv, getCv, listCvs, renameCv } from "../src/lib/cv/files";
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

    const cvText = "Maya Chen\nmaya@example.com\n\nSummary\nProduct designer.\n\nExperience\n- Designed a design system in Figma used by 4 squads.\n";
    const createdA = await createCvFromText(userA.id, {
      name: "A CV",
      originalFilename: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: cvText.length,
      text: cvText,
    });
    const createdB = await createCvFromText(userB.id, {
      name: "B CV",
      originalFilename: "b.pdf",
      mimeType: "application/pdf",
      sizeBytes: cvText.length,
      text: cvText,
    });
    assert.equal(createdA.ok && createdB.ok, true);
    if (!createdA.ok || !createdB.ok) throw new Error("cv seed failed");

    assert.equal(await getCv(userB.id, createdA.cv.id), null);
    assert.equal((await renameCv(userB.id, createdA.cv.id, "Stolen")).ok, false);
    assert.equal(await deleteCv(userB.id, createdA.cv.id), false);
    assert.deepEqual(
      (await listCvs(userB.id)).map((cv) => cv.name),
      ["B CV"],
    );
    assert.equal((await getCv(userA.id, createdA.cv.id))?.name, "A CV");
    assert.equal((await renameCv(userA.id, createdA.cv.id, "A CV renamed")).ok, true);
    assert.equal((await getCv(userA.id, createdA.cv.id))?.name, "A CV renamed");

    await assert.rejects(
      () =>
        updateApplication(userB.id, appB.id, sample("Only B"), {
          jobDescription: "Design systems and Figma",
          cvFileId: createdA.cv.id,
        }),
      (error: unknown) => error instanceof CvAccessError,
    );
    const unlinked = await prisma.application.findUnique({ where: { id: appB.id } });
    assert.equal(unlinked?.cvFileId, null);
    assert.equal(unlinked?.jobDescription, null);

    const linked = await updateApplication(userA.id, appA.id, sample("Only A"), {
      jobDescription: "Product design and Figma",
      cvFileId: createdA.cv.id,
    });
    assert.equal(linked?.cvFileId, createdA.cv.id);

    // Persist layout evidence separately even while Regular hides the ATS checklist.
    await prisma.cvFile.update({
      where: { id: createdA.cv.id, userId: userA.id },
      data: { layoutSignals: { hasTable: true, multiColumn: true } },
    });
    const check = await prisma.cvJobMatch.create({
      data: {
        userId: userA.id, cvFileId: createdA.cv.id, jobDescription: "Figma required. Docker is optional.",
        score: 0, details: {},
      },
    });
    assert.equal((await setCvType(userB.id, createdA.cv.id, "REGULAR")).ok, false);
    await setCvType(userA.id, createdA.cv.id, "REGULAR");
    assert.equal((await getCv(userA.id, createdA.cv.id))?.overallScore, null);
    const regular = await prisma.cvJobMatch.findUniqueOrThrow({ where: { id: check.id } });
    assert.equal(regular.score, 75);
    await setCvType(userA.id, createdA.cv.id, "TECH");
    const reloaded = await getCv(userA.id, createdA.cv.id);
    assert.ok(reloaded);
    assert.ok(reloaded.issues.some((issue) => issue.code === "multi_column"));
    assert.ok(reloaded.issues.some((issue) => issue.code === "tables_or_odd_characters"));
    const refreshed = await prisma.cvJobMatch.findUniqueOrThrow({ where: { id: check.id } });
    const metadata = (value: unknown) => parseMatchDetails((value as { match: unknown }).match);
    assert.equal(metadata(regular.details)?.weights.keywords, 100);
    assert.equal(metadata(refreshed.details)?.weights.quality, 20);
    assert.equal(metadata(refreshed.details)?.breakdown.quality, reloaded.overallScore);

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

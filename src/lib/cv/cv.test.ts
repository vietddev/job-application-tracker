import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzeCvText } from "@/lib/cv/analyze";
import { authorizeCvLink, readOwnedCv, readOwnedJobCheck } from "@/lib/cv/access";
import { extractCv } from "@/lib/cv/extract";
import { MAX_CV_BYTES, identifyCvUpload } from "@/lib/cv/file";
import { CV_TOO_LARGE_MESSAGE, cvFileTooLarge, cvUploadErrorMessage } from "@/lib/cv/limits";
import { hasOddCharacters } from "@/lib/cv/issues";
import { MATCH_WEIGHTS, highlightMissing, scoreJobMatch } from "@/lib/cv/job-match";
import { OVERALL_WEIGHTS, overallScoreFrom } from "@/lib/cv/overall";
import { looksLikeMultiColumn } from "@/lib/cv/sections";

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures");

function fixture(name: string) {
  return new Uint8Array(readFileSync(path.join(fixtures, name)));
}

const readable = `Maya Chen
maya@example.com

Summary
Product designer who builds design systems and prototypes in Figma for editor tools.

Experience
Product Designer, Northwind
- Designed a design system in Figma used by 4 product squads.
- Responsible for various design tasks across the marketing site.
- Led user research and prototyping with engineers.

Education
BFA Graphic Design, Rhode Island School of Design

Skills
Figma, prototyping, user research, accessibility
`;

describe("file type checks", () => {
  it("accepts a PDF and a DOCX when the name and the bytes agree", () => {
    const pdf = identifyCvUpload("maya.pdf", fixture("text-cv.pdf"));
    const docx = identifyCvUpload("maya.docx", fixture("text-cv.docx"));
    assert.equal(pdf.ok && pdf.kind, "pdf");
    assert.equal(docx.ok && docx.kind, "docx");
  });

  it("rejects a file whose extension and magic bytes disagree", () => {
    assert.equal(identifyCvUpload("maya.docx", fixture("text-cv.pdf")).ok, false);
    assert.equal(identifyCvUpload("maya.pdf", fixture("text-cv.docx")).ok, false);
    assert.equal(identifyCvUpload("notes.txt", fixture("text-cv.pdf")).ok, false);
  });

  it("rejects an empty file and a file over 4 MB", () => {
    assert.equal(identifyCvUpload("empty.pdf", new Uint8Array()).ok, false);
    const oversized = new Uint8Array(MAX_CV_BYTES + 1);
    oversized.set(fixture("text-cv.pdf").slice(0, 8));
    const result = identifyCvUpload("big.pdf", oversized);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, CV_TOO_LARGE_MESSAGE);
    assert.equal(cvFileTooLarge(MAX_CV_BYTES), false);
    assert.equal(cvFileTooLarge(MAX_CV_BYTES + 1), true);
    assert.equal(cvUploadErrorMessage(413, null, "Couldn't read that file."), CV_TOO_LARGE_MESSAGE);
    assert.equal(
      cvUploadErrorMessage(413, { error: "That file is larger than 4 MB." }, "Couldn't read that file."),
      CV_TOO_LARGE_MESSAGE,
    );
    assert.equal(cvUploadErrorMessage(400, null, "Couldn't read that file."), "Couldn't read that file.");
    assert.equal(cvUploadErrorMessage(500, { error: "Upload a PDF or DOCX." }, "fallback"), "Upload a PDF or DOCX.");
  });
});

function buildPdf(content: string) {
  const stream = content.endsWith("\n") ? content : `${content}\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body));
    body += object;
  }
  const xref = Buffer.byteLength(body);
  let table = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    table += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  body += `${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(Buffer.from(body));
}

describe("extraction", () => {
  it("reads text and sections from a text PDF", async () => {
    const extracted = await extractCv("text-cv.pdf", fixture("text-cv.pdf"));
    assert.equal(extracted.ok, true);
    if (!extracted.ok) return;
    assert.match(extracted.document.text, /Maya Chen/);
    assert.match(extracted.document.text, /Experience/);
    const analysis = analyzeCvText(extracted.document.text, { multiColumn: extracted.document.multiColumn });
    assert.equal(analysis.sections.experience.found, true);
    assert.equal(analysis.sections.education.found, true);
    assert.equal(analysis.sections.skills.found, true);
    assert.equal(analysis.sections.contact.found, true);
    assert.equal(analysis.issues.some((issue) => issue.code === "no_text"), false);
  });

  it("reads text from a DOCX", async () => {
    const extracted = await extractCv("text-cv.docx", fixture("text-cv.docx"));
    assert.equal(extracted.ok, true);
    if (!extracted.ok) return;
    assert.match(extracted.document.text, /Maya Chen/);
    assert.match(extracted.document.text, /Experience/);
    const analysis = analyzeCvText(extracted.document.text, { hasTable: extracted.document.hasTable });
    assert.equal(analysis.sections.summary.found, true);
    assert.equal(analysis.sections.projects.found, false);
  });

  it("keeps a larger-font name line whose glyphs sit on different baselines", async () => {
    const bytes = buildPdf(`BT
/F1 28 Tf
1 0 0 1 72 750 Tm
(Test) Tj
1 0 0 1 160 740 Tm
(Person) Tj
/F2 11 Tf
1 0 0 1 72 700 Tm
(test@example.com) Tj
1 0 0 1 72 682 Tm
(Experience) Tj
1 0 0 1 72 664 Tm
(Product Designer, Northwind) Tj
1 0 0 1 72 646 Tm
(Designed a design system in Figma.) Tj
ET
`);
    const extracted = await extractCv("large-name.pdf", bytes);
    assert.equal(extracted.ok, true);
    if (!extracted.ok) return;
    assert.match(extracted.document.text, /Test Person/);
    assert.match(extracted.document.text, /Experience/);
    assert.ok(extracted.document.text.indexOf("Test Person") < extracted.document.text.indexOf("Experience"));
  });

  it("flags an image-only PDF as having no extractable text", async () => {
    const extracted = await extractCv("image-only.pdf", fixture("image-only.pdf"));
    assert.equal(extracted.ok, true);
    if (!extracted.ok) return;
    const analysis = analyzeCvText(extracted.document.text);
    assert.equal(analysis.issues.some((issue) => issue.code === "no_text"), true);
    assert.equal(analysis.overallScore, 0);
    assert.equal(analysis.sections.experience.found, false);
  });
});

describe("section detection and ATS flags", () => {
  it("says which sections are missing", () => {
    const analysis = analyzeCvText(readable);
    assert.equal(analysis.sections.projects.found, false);
    assert.equal(analysis.sections.experience.found, true);
    assert.ok(analysis.overallDetails.fixes.some((fix) => fix.id === "section:projects"));
  });

  it("flags a likely multi-column layout from text positions", () => {
    const items = [
      ...Array.from({ length: 8 }, (_, index) => ({ text: `Left line ${index} about work`, x: 40, y: 700 - index * 16 })),
      ...Array.from({ length: 8 }, (_, index) => ({ text: `Right line ${index} about work`, x: 340, y: 700 - index * 16 })),
    ];
    assert.equal(looksLikeMultiColumn(items), true);
    const analysis = analyzeCvText(readable, { items });
    assert.ok(analysis.issues.some((issue) => issue.code === "multi_column"));
  });

  it("does not flag a single column", () => {
    const items = Array.from({ length: 12 }, (_, index) => ({
      text: `A full line of experience ${index}`,
      x: 72,
      y: 700 - index * 16,
    }));
    assert.equal(looksLikeMultiColumn(items), false);
    const analysis = analyzeCvText(readable, { items });
    assert.equal(analysis.issues.some((issue) => issue.code === "multi_column"), false);
  });

  it("flags tables and odd characters", () => {
    assert.equal(hasOddCharacters("Clean words about design systems."), false);
    const table = analyzeCvText(`${readable}\n| Tool | Level |\n`, { hasTable: true });
    assert.ok(table.issues.some((issue) => issue.code === "tables_or_odd_characters"));
    const odd = analyzeCvText(`${readable}\nBroken \uFFFD glyph`);
    assert.ok(odd.issues.some((issue) => issue.code === "tables_or_odd_characters"));
  });

  it("flags missing standard headings", () => {
    const analysis = analyzeCvText("Maya Chen\nmaya@example.com\n\nI design products and write a lot of words about that work every day.");
    assert.ok(analysis.issues.some((issue) => issue.code === "missing_headings"));
    const found = analysis.issues.find((issue) => issue.code === "missing_headings");
    assert.match(found?.detail ?? "", /Experience/);
    assert.match(found?.detail ?? "", /Skills/);
  });
});

describe("overall CV check", () => {
  it("weights readability, bullets, completeness, and length to 100", () => {
    const sum = Object.values(OVERALL_WEIGHTS).reduce((total, weight) => total + weight, 0);
    assert.equal(sum, 100);
    assert.equal(
      overallScoreFrom({ readability: 100, bullets: 0, completeness: 0, length: 0 }),
      30,
    );
    assert.equal(
      overallScoreFrom({ readability: 0, bullets: 100, completeness: 0, length: 0 }),
      30,
    );
    assert.equal(
      overallScoreFrom({ readability: 0, bullets: 0, completeness: 100, length: 0 }),
      20,
    );
    assert.equal(
      overallScoreFrom({ readability: 0, bullets: 0, completeness: 0, length: 100 }),
      20,
    );
  });

  it("points at a weak bullet, vague wording, and a missing number", () => {
    const analysis = analyzeCvText(readable);
    const weak = analysis.overallDetails.fixes.find((fix) => fix.bulletText?.startsWith("Responsible for various"));
    assert.ok(weak);
    assert.equal(weak?.canImprove, true);
    assert.equal(typeof weak?.line, "number");
    assert.match(weak?.title ?? "", /vague wording/);
    const again = analyzeCvText(readable);
    assert.deepEqual(again.overallDetails, analysis.overallDetails);
    assert.equal(analysis.overallDetails.label, "estimated CV check");
  });

  it("calls out a CV that is too long", () => {
    const filler = Array.from({ length: 80 }, (_, index) => `Shipped a design system used by ${index + 2} squads and wrote the documentation.`).join("\n- ");
    const long = `${readable}\n- ${filler}`;
    const analysis = analyzeCvText(long);
    assert.ok(analysis.overallDetails.wordCount > 800);
    assert.ok(analysis.overallDetails.fixes.some((fix) => fix.id === "length:long"));
    assert.ok(analysis.overallDetails.fixes[0].priority >= analysis.overallDetails.fixes.at(-1)!.priority);
  });
});

describe("job match", () => {
  it("uses keyword match, experience relevance, and CV quality", () => {
    const sum = Object.values(MATCH_WEIGHTS).reduce((total, weight) => total + weight, 0);
    assert.equal(sum, 100);
    const analysis = analyzeCvText(readable);
    const jobDescription = "Figma and Figma design systems. TypeScript is required. TypeScript daily. React is a plus.";
    const keywords = ["Figma", "design systems", "TypeScript", "React"];
    const first = scoreJobMatch({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      keywords,
      targetRole: "Product Designer",
      overallScore: analysis.overallScore,
      keywordSource: "heuristic",
      jobDescription,
    });
    const second = scoreJobMatch({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      keywords,
      targetRole: "Product Designer",
      overallScore: analysis.overallScore,
      keywordSource: "heuristic",
      jobDescription,
    });
    assert.deepEqual(first, second);
    assert.equal(first.label, "estimated fit");
    assert.deepEqual(first.matchedKeywords, ["Figma", "design systems"]);
    assert.deepEqual(first.missingKeywords, ["TypeScript", "React"]);
    assert.equal(first.breakdown.keywords, 50);
    assert.equal(first.highlightedMissing[0], "TypeScript");
    assert.deepEqual(highlightMissing(["React", "TypeScript"], jobDescription)[0], "TypeScript");
    const weighted = Math.round(
      (first.breakdown.keywords * 50 + first.breakdown.experience * 30 + first.breakdown.quality * 20) / 100,
    );
    assert.equal(first.score, weighted);
  });
});

describe("CV isolation", () => {
  const own = { id: "cv-a", userId: "user-a", name: "Mine" };
  const other = { id: "cv-b", userId: "user-b", name: "Theirs" };

  it("refuses to read another user's saved job check", () => {
    const own = { id: "check-a", userId: "user-a" };
    const other = { id: "check-b", userId: "user-b" };
    assert.equal(readOwnedJobCheck("user-a", other), null);
    assert.equal(readOwnedJobCheck("user-a", null), null);
    assert.equal(readOwnedJobCheck("user-a", own)?.id, "check-a");
  });

  it("refuses to read another user's CV", () => {
    assert.equal(readOwnedCv("user-a", other), null);
    assert.equal(readOwnedCv("user-a", null), null);
    assert.equal(readOwnedCv("user-a", undefined), null);
    assert.equal(readOwnedCv("user-a", own)?.id, "cv-a");
  });

  it("refuses to link another user's CV and allows an unlink", () => {
    assert.deepEqual(authorizeCvLink("user-a", other.id, other), { ok: false, reason: "not_found" });
    assert.deepEqual(authorizeCvLink("user-a", "cv-a", null), { ok: false, reason: "not_found" });
    assert.deepEqual(authorizeCvLink("user-a", "cv-a", { id: "other-id", userId: "user-a" }), {
      ok: false,
      reason: "not_found",
    });
    assert.deepEqual(authorizeCvLink("user-a", own.id, own), { ok: true, cvFileId: "cv-a" });
    assert.deepEqual(authorizeCvLink("user-a", null, null), { ok: true, cvFileId: null });
    assert.deepEqual(authorizeCvLink("user-a", "", other), { ok: true, cvFileId: null });
  });
});

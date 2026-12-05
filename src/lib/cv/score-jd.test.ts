import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractKeywordsHeuristic } from "@/lib/ats/keywords";
import { analyzeCvText } from "@/lib/cv/analyze";
import { scoreJobMatch } from "@/lib/cv/job-match";
import { jdScoreFromCv, scoreCvAgainstJob } from "@/lib/cv/score-jd";

const readable = `Maya Chen
maya@example.com

Summary
Product designer who builds design systems and prototypes in Figma for editor tools.

Experience
Product Designer, Northwind
- Designed a design system in Figma used by 4 product squads.
- Led user research and prototyping with engineers.

Education
BFA Graphic Design, Rhode Island School of Design

Skills
Figma, prototyping, user research, accessibility
`;

const jobDescription = [
  "Product Designer",
  "Requirements: Figma and design systems. Figma daily.",
  "TypeScript is required. TypeScript in production. TypeScript with React.",
  "React is a plus.",
].join("\n");

describe("job description scoring", () => {
  it("uses the same deterministic keyword match as an application", () => {
    const analysis = analyzeCvText(readable);
    const first = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: analysis.overallScore,
      jobDescription,
      targetRole: "Product Designer",
    });
    const second = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: analysis.overallScore,
      jobDescription,
      targetRole: "Product Designer",
    });
    assert.deepEqual(first, second);
    const keywords = extractKeywordsHeuristic(jobDescription);
    const direct = scoreJobMatch({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      keywords,
      targetRole: "Product Designer",
      overallScore: analysis.overallScore,
      keywordSource: "heuristic",
      jobDescription,
    });
    assert.deepEqual(first.details, direct);
    assert.equal(first.details.keywordSource, "heuristic");
    assert.ok(first.details.matchedKeywords.some((keyword) => /figma/i.test(keyword)));
    assert.ok(first.details.missingKeywords.some((keyword) => /typescript/i.test(keyword)));
    assert.equal(first.fixes[0]?.title.toLowerCase().includes("typescript"), true);
    assert.match(first.fixes[0]?.detail ?? "", /did not find it/);
  });

  it("changes experience relevance when the job title changes and ignores company", () => {
    const analysis = analyzeCvText(readable);
    const cv = {
      extractedText: analysis.text,
      sections: analysis.sections,
      overallScore: analysis.overallScore,
    };
    const designer = jdScoreFromCv(cv, {
      jobDescription,
      role: "Product Designer",
      company: "Northwind",
    });
    const unrelated = jdScoreFromCv(cv, {
      jobDescription,
      role: "zzzzqqqq",
      company: "Elsewhere",
    });
    assert.equal(designer.ok, true);
    assert.equal(unrelated.ok, true);
    if (!designer.ok || !unrelated.ok) return;
    assert.equal(designer.company, "Northwind");
    assert.equal(designer.role, "Product Designer");
    assert.notEqual(designer.details.breakdown.experience, unrelated.details.breakdown.experience);
    assert.deepEqual(designer.details.matchedKeywords, unrelated.details.matchedKeywords);
  });

  it("requires a job description and refuses a CV the caller does not own", () => {
    const analysis = analyzeCvText(readable);
    const cv = {
      extractedText: analysis.text,
      sections: analysis.sections,
      overallScore: analysis.overallScore,
    };
    const unowned = jdScoreFromCv(null, { jobDescription });
    assert.deepEqual(unowned, { ok: false, status: 404, error: "CV not found." });
    const empty = jdScoreFromCv(cv, { jobDescription: "   ", role: "Designer" });
    assert.equal(empty.ok, false);
    if (!empty.ok) {
      assert.equal(empty.status, 400);
      assert.match(empty.error, /job description/i);
    }
    const tooLong = jdScoreFromCv(cv, { jobDescription: "word ".repeat(10_000) });
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) assert.equal(tooLong.status, 400);
  });
});

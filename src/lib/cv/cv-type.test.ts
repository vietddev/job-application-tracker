import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyzeCvText } from "@/lib/cv/analyze";
import { applyCvType, detectCvType, resolveCvType } from "@/lib/cv/cv-type";
import { MATCH_WEIGHTS } from "@/lib/cv/job-match";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";

const barista = `Aino Korhonen
aino@example.com

Experience
Barista, Kahvila Regatta — Helsinki
- Made espresso drinks and handled the till on weekend shifts.

Skills
Customer service, hygieniapassi, Finnish, English
`;

const software = `Alex Rivera
alex@example.com

Experience
Software Developer, Northwind
- Developed internal tools in Python and React.

Skills
Python, React, PostgreSQL, Git
`;

describe("CV type", () => {
  it("detects service work as regular and software as tech", () => {
    assert.equal(detectCvType(barista), "REGULAR");
    assert.equal(detectCvType(software), "TECH");
    assert.equal(resolveCvType(barista, null), "REGULAR");
    assert.equal(resolveCvType(barista, "TECH"), "TECH");
    assert.equal(resolveCvType(software, "REGULAR"), "REGULAR");
  });

  it("drops the ATS score for a regular CV and keeps it for a tech CV", () => {
    const regular = applyCvType(analyzeCvText(barista), "REGULAR");
    assert.equal(regular.cvType, "REGULAR");
    assert.equal(regular.overallScore, null);
    assert.equal(regular.overallDetails, null);
    assert.deepEqual(regular.issues, []);
    assert.equal(regular.sections.experience.found, true);
    assert.match(regular.text, /espresso/i);

    const tech = applyCvType(analyzeCvText(software), "TECH");
    assert.equal(tech.cvType, "TECH");
    assert.equal(typeof tech.overallScore, "number");
    assert.ok((tech.overallScore ?? 0) > 0);
    assert.ok(tech.overallDetails);
    assert.ok(tech.overallDetails.fixes.some((fix) => fix.id === "section:projects"));
  });

  it("scores a regular CV from the job ad only, including a Finnish skill name", () => {
    const analysis = analyzeCvText(barista);
    const jobDescription = [
      "Haemme baristaa Kahvila Hakaniemeen.",
      "Requirements",
      "- Asiakaspalvelu ja kassatyö",
      "- Hygieniapassi",
      "- TypeScript",
    ].join("\n");
    const lowQuality = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: 0,
      jobDescription,
      targetRole: "Barista",
      regular: true,
    });
    const highQuality = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: 100,
      jobDescription,
      targetRole: "Barista",
      regular: true,
    });
    const withAts = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: 0,
      jobDescription,
      targetRole: "Barista",
    });
    assert.equal(lowQuality.details.score, highQuality.details.score);
    assert.notEqual(lowQuality.details.score, withAts.details.score);
    const expected = Math.round(
      (lowQuality.details.breakdown.keywords * MATCH_WEIGHTS.keywords +
        lowQuality.details.breakdown.experience * MATCH_WEIGHTS.experience) /
        (MATCH_WEIGHTS.keywords + MATCH_WEIGHTS.experience),
    );
    assert.equal(lowQuality.details.score, expected);
    assert.equal(lowQuality.details.breakdown.quality, 0);
    assert.ok(lowQuality.details.matchedKeywords.some((keyword) => /customer service|hygiene/i.test(keyword)));
    assert.ok(lowQuality.details.missingKeywords.some((keyword) => /typescript/i.test(keyword)));
    assert.ok(lowQuality.details.score >= 50);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyzeCvText } from "@/lib/cv/analyze";
import { cvProfile } from "@/lib/cv/profile";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";

const baristaCv = `Aino Korhonen
aino@example.com
+358 40 555 1234
Helsinki

Summary
Barista and cashier. Finnish and English. Hygiene passport. Available for mornings, evenings, and weekends.

Experience
Barista, Kahvila Regatta — Helsinki
2023 – Present
- Made espresso drinks and kept the bar clean on busy weekend shifts.
- Handled cash and the POS till.

Cashier, K-Market — Helsinki
2022 – 2023
- Served customers and stocked shelves.

Education
Vocational qualification in hospitality, Helsinki
2022

Skills
Espresso, customer service, cash handling, POS, hygieniapassi, Finnish, English, shift work
`;

const cafeJob = `Barista, Helsinki

Kahvila Hakaniemi hakee baristaa aamuvuoroihin ja viikonloppuihin.

Requirements
- Espresso and customer service
- Cash handling and POS
- Hygiene passport (hygieniapassi)
- Finnish and English
- Available for weekends and evenings
`;

const softwareJob = `Software Engineer Intern

Requirements
- TypeScript and React
- Python and PostgreSQL
- Machine learning or PyTorch
- Docker and Git
`;

const filler = /^(especially|expect|should|nearing|higher|field|previous|active|industry)$/i;

describe("service CVs", () => {
  it("checks a short café CV without asking for projects, GitHub, or tech metrics", () => {
    const analysis = analyzeCvText(baristaCv);
    assert.equal(cvProfile(baristaCv), "service");
    assert.ok(analysis.overallScore >= 75, `overall ${analysis.overallScore}`);
    assert.equal(analysis.sections.projects.found, false);
    const blob = analysis.overallDetails.fixes.map((fix) => `${fix.title} ${fix.detail}`).join("\n");
    assert.equal(/project/i.test(blob), false);
    assert.equal(/github/i.test(blob), false);
    assert.equal(/missing a number/i.test(blob), false);
    assert.equal(analysis.overallDetails.fixes.some((fix) => fix.id === "section:projects"), false);
  });

  it("scores a barista CV highly against a café posting and low against a software posting", () => {
    const analysis = analyzeCvText(baristaCv);
    const cafe = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: analysis.overallScore,
      jobDescription: cafeJob,
      targetRole: "Barista",
    });
    const software = scoreCvAgainstJob({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      overallScore: analysis.overallScore,
      jobDescription: softwareJob,
      targetRole: "Software Engineer Intern",
    });

    assert.ok(cafe.details.score != null && software.details.score != null);
    assert.ok(cafe.details.score >= 70, `cafe ${cafe.details.score}`);
    assert.ok(software.details.score <= 45, `software ${software.details.score}`);
    assert.ok(cafe.details.score > software.details.score);
    assert.ok(cafe.details.matchedKeywords.some((keyword) => /espresso|barista|customer service|hygiene/i.test(keyword)));
    assert.ok(cafe.details.breakdown.experience >= 60, `experience ${cafe.details.breakdown.experience}`);

    for (const keyword of [...cafe.details.missingKeywords, ...software.details.missingKeywords]) {
      assert.equal(filler.test(keyword), false, keyword);
    }
    assert.ok(software.fixes.length > 0);
    for (const fix of software.fixes) {
      assert.equal(filler.test(fix.title.replace(/^Missing\s+/i, "")), false);
      assert.equal(/barista|espresso|hygiene|github/i.test(fix.title), false);
    }
    assert.ok(software.fixes.some((fix) => /typescript|react|python|postgresql|pytorch|docker|git/i.test(fix.title)));
    assert.equal(
      software.details.missingKeywords.some((keyword) => /^(especially|team|experience)$/i.test(keyword)),
      false,
    );
  });
});

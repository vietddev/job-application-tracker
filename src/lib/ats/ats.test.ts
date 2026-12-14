import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractKeywordsHeuristic, isJobSkill, keywordImportance, matchKeywordList } from "@/lib/ats/keywords";
import { bulletQuality, scoreBullet } from "@/lib/ats/score";
import { keywordMatches, indexText, stem, stemVariants, tokensShareStem } from "@/lib/ats/text";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";

describe("keyword matcher", () => {
  it("normalises case and punctuation", () => {
    const index = indexText("Built the design-system with React.");
    assert.equal(keywordMatches("Design System", index), true);
    assert.equal(keywordMatches("react", index), true);
  });

  it("stems simple verb and plural endings", () => {
    assert.ok(stemVariants("designing").includes("design"));
    assert.ok(stemVariants("designed").includes("design"));
    const index = indexText("Designed and shipping design systems.");
    assert.equal(keywordMatches("designing", index), true);
    assert.equal(keywordMatches("systems", index), true);
  });

  it("matches synonyms in either direction", () => {
    assert.equal(keywordMatches("JavaScript", indexText("Wrote JS for the dashboard.")), true);
    assert.equal(keywordMatches("JS", indexText("Maintained the JavaScript client.")), true);
    assert.equal(keywordMatches("Kubernetes", indexText("Deployed the workers on k8s.")), true);
    assert.equal(keywordMatches("k8s", indexText("Ran Kubernetes in production.")), true);
    assert.equal(keywordMatches("machine learning", indexText("Shipped an ML ranking model.")), true);
    assert.equal(keywordMatches("ML", indexText("Studied machine learning.")), true);
  });

  it("does not match a shorter word inside a longer token", () => {
    assert.equal(keywordMatches("java", indexText("JavaScript and Java are different.")), true);
    assert.equal(keywordMatches("java", indexText("Only JavaScript is listed.")), false);
    assert.equal(keywordMatches("react", indexText("A reactive cache.")), false);
  });

  it("splits matched and missing keywords", () => {
    const result = matchKeywordList(["Figma", "TypeScript", "design systems"], "Figma design systems");
    assert.deepEqual(result.matched, ["Figma", "design systems"]);
    assert.deepEqual(result.missing, ["TypeScript"]);
  });

  it("treats develop, developer, and development as the same word", () => {
    assert.equal(stem("development"), stem("developer"));
    assert.equal(stem("developing"), stem("developed"));
    assert.equal(stem("development"), "develop");
    assert.ok(tokensShareStem("designer", "designing"));
    assert.equal(keywordMatches("development", indexText("Worked as a developer and developed features.")), true);
  });

  it("treats Helsinki service terms and their Finnish names as the same skill", () => {
    assert.equal(keywordMatches("customer service", indexText("Vahva asiakaspalvelu")), true);
    assert.equal(keywordMatches("hygiene passport", indexText("Voimassa oleva hygieniapassi")), true);
    assert.equal(keywordMatches("cleaning", indexText("Siivous ja toimitilahuolto")), true);
    assert.equal(keywordMatches("warehouse", indexText("Varastotyö ja keräily")), true);
    assert.equal(keywordMatches("POS", indexText("Kokemusta kassasta")), true);
    assert.equal(keywordMatches("Finnish", indexText("Suomi ja englanti")), true);
  });

  it("does not flag job-ad filler, and matches development from developer", () => {
    const jobDescription = [
      "We especially expect you to be active in the industry.",
      "You should expect a higher level of ownership.",
      "This team is nearing a launch in the field.",
      "Previous experience is welcome.",
      "We especially want someone who should stay active.",
      "You should expect to work in the field.",
      "The industry is nearing a shift. Higher impact is expected.",
      "Previous teams were especially active.",
      "Requirements",
      "- Software development of production features",
      "- TypeScript",
    ].join("\n");
    const cv = "Software developer who developed internal tools and shipped them.";
    const scored = scoreCvAgainstJob({
      text: cv,
      experienceText: cv,
      overallScore: 70,
      jobDescription,
      targetRole: "Software developer",
    });
    const banned = /^(especially|expect|should|nearing|higher|field|previous|active|industry)$/i;
    for (const keyword of [...scored.details.missingKeywords, ...scored.details.matchedKeywords]) {
      assert.equal(banned.test(keyword), false, keyword);
    }
    assert.ok(scored.details.matchedKeywords.some((keyword) => /develop/i.test(keyword)));
    assert.equal(
      scored.details.missingKeywords.some((keyword) => /develop/i.test(keyword)),
      false,
    );
    assert.ok(scored.fixes.length > 0);
    for (const fix of scored.fixes) {
      const skill = fix.title.replace(/^Missing\s+/i, "");
      assert.equal(banned.test(skill), false);
      assert.equal(isJobSkill(skill), true);
    }
    assert.ok(scored.fixes.some((fix) => /typescript/i.test(fix.title)));
  });

  it("does not glue neighboring skills into a fake phrase", () => {
    const keywords = extractKeywordsHeuristic(
      "AI Engineering Intern\nRequirements\n- Docker\n- Stakeholder management\n- Python and TypeScript\n- Software development with Python",
    );
    assert.equal(keywords.some((keyword) => /docker stakeholder/i.test(keyword)), false);
    assert.equal(keywords.some((keyword) => /python typescript/i.test(keyword)), false);
    assert.equal(keywords.some((keyword) => /software engineering/i.test(keyword)), false);
    assert.ok(keywords.some((keyword) => /docker/i.test(keyword)));
    assert.ok(keywords.some((keyword) => /stakeholder management/i.test(keyword)));
    assert.ok(keywords.some((keyword) => /software development|development/i.test(keyword)));
    assert.equal(
      keywordMatches("software development", indexText("Worked as a developer."), true),
      true,
    );
  });

  it("ranks a requirements skill above a more frequent skill outside that section", () => {
    const jobDescription = [
      "React. React. React.",
      "Requirements",
      "Docker",
    ].join("\n");
    assert.ok(keywordImportance("Docker", jobDescription) > keywordImportance("React", jobDescription));
  });

  it("extracts lexicon terms without calling a model", () => {
    const keywords = extractKeywordsHeuristic(
      "Requirements: JavaScript, k8s, and design systems. 5+ years of experience.",
    );
    assert.ok(keywords.some((keyword) => /javascript/i.test(keyword)));
    assert.ok(keywords.some((keyword) => /kubernetes/i.test(keyword)));
    assert.ok(keywords.some((keyword) => /design systems/i.test(keyword)));
    assert.equal(keywords.some((keyword) => keyword.toLowerCase() === "experience"), false);
  });
});

describe("bullet scoring", () => {
  it("scores action-verb bullets above vague ones", () => {
    const strong = scoreBullet("Designed a design system used by 4 squads.");
    const weak = scoreBullet("Responsible for stuff");
    assert.ok(strong > weak);
    assert.ok(strong >= 85);
    assert.equal(weak, 0);
    assert.ok(bulletQuality(["Designed a design system used by 4 squads."]) > bulletQuality(["Responsible for stuff"]));
  });
});

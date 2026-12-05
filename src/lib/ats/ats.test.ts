import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractKeywordsHeuristic, matchKeywordList } from "@/lib/ats/keywords";
import {
  WEIGHTS,
  bulletQuality,
  estimatedFit,
  experienceRelevance,
  formattingScore,
  scoreBullet,
  scoreResume,
  sectionCompleteness,
} from "@/lib/ats/score";
import { keywordMatches, indexText, stemVariants } from "@/lib/ats/text";
import { emptyResumeContent, type ResumeContent } from "@/lib/resume/content";

function resume(partial: Partial<ResumeContent> = {}): ResumeContent {
  return { ...emptyResumeContent("Maya Chen"), ...partial };
}

const sample = resume({
  contact: {
    fullName: "Maya Chen",
    email: "maya@example.com",
    phone: "",
    location: "Brooklyn, NY",
    website: "https://maya.example",
  },
  summary:
    "Product designer focused on design systems, prototyping, and research for complex editor tools.",
  experience: [
    {
      id: "exp-1",
      title: "Product Designer",
      company: "Northwind",
      location: "New York",
      startDate: "2021",
      endDate: "Present",
      bullets: [
        {
          id: "b-1",
          text: "Designed a design system in Figma and cut review time by 18%.",
        },
        {
          id: "b-2",
          text: "Led user research and prototyping with engineers on the editor.",
        },
      ],
    },
  ],
  education: [
    {
      id: "ed-1",
      school: "RISD",
      degree: "BFA",
      field: "Graphic Design",
      startDate: "2014",
      endDate: "2018",
      details: "",
    },
  ],
  projects: [
    {
      id: "pr-1",
      name: "Harbor",
      url: "",
      description: "A tracker for product design job searches.",
      bullets: [],
    },
  ],
  skills: ["Figma", "prototyping", "accessibility", "user research"],
});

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

describe("score calculation", () => {
  it("uses the published weights and they sum to 100", () => {
    assert.deepEqual(WEIGHTS, {
      keywords: 40,
      experience: 20,
      bullets: 15,
      completeness: 15,
      formatting: 10,
    });
    const sum = Object.values(WEIGHTS).reduce((total, weight) => total + weight, 0);
    assert.equal(sum, 100);
  });

  it("weights each component on a 0-100 scale", () => {
    assert.equal(
      estimatedFit({ keywords: 100, experience: 0, bullets: 0, completeness: 0, formatting: 0 }),
      40,
    );
    assert.equal(
      estimatedFit({ keywords: 0, experience: 100, bullets: 0, completeness: 0, formatting: 0 }),
      20,
    );
    assert.equal(
      estimatedFit({ keywords: 0, experience: 0, bullets: 100, completeness: 0, formatting: 0 }),
      15,
    );
    assert.equal(
      estimatedFit({ keywords: 0, experience: 0, bullets: 0, completeness: 100, formatting: 0 }),
      15,
    );
    assert.equal(
      estimatedFit({ keywords: 0, experience: 0, bullets: 0, completeness: 0, formatting: 100 }),
      10,
    );
    assert.equal(
      estimatedFit({ keywords: 100, experience: 100, bullets: 100, completeness: 100, formatting: 100 }),
      100,
    );
    assert.equal(
      estimatedFit({ keywords: 0, experience: 0, bullets: 0, completeness: 0, formatting: 0 }),
      0,
    );
  });

  it("scores action-verb bullets above vague ones", () => {
    const strong = scoreBullet("Designed a design system used by 4 squads.");
    const weak = scoreBullet("Responsible for stuff");
    assert.ok(strong > weak);
    assert.ok(strong >= 85);
    assert.equal(weak, 0);
    assert.ok(bulletQuality(["Designed a design system used by 4 squads."]) > bulletQuality(["Responsible for stuff"]));
  });

  it("scores section completeness and formatting deterministically", () => {
    assert.equal(sectionCompleteness(emptyResumeContent()), 0);
    assert.equal(sectionCompleteness(sample), 100);
    assert.equal(formattingScore(sample), 100);
    assert.ok(formattingScore({ ...sample, experience: [{ ...sample.experience[0], startDate: "Spring" }] }) < 100);
  });

  it("keeps a stable estimated fit for the same resume and keywords", () => {
    const keywords = ["Figma", "design systems", "user research", "TypeScript", "React"];
    const first = scoreResume({
      resume: sample,
      keywords,
      targetRole: "Product Designer",
      keywordSource: "heuristic",
    });
    const second = scoreResume({
      resume: sample,
      keywords,
      targetRole: "Product Designer",
      keywordSource: "heuristic",
    });
    assert.deepEqual(first, second);
    assert.equal(first.label, "estimated fit");
    assert.deepEqual(first.matchedKeywords, ["Figma", "design systems", "user research"]);
    assert.deepEqual(first.missingKeywords, ["TypeScript", "React"]);
    assert.equal(first.breakdown.keywords, 60);
    assert.equal(first.score, estimatedFit(first.breakdown));
    assert.ok(first.fixes.some((fix) => fix.keyword === "TypeScript" && fix.canRewrite));
    assert.ok(experienceRelevance(sample, keywords, "Product Designer") >= 50);
  });
});

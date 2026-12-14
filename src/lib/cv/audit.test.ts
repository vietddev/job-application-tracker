import assert from "node:assert/strict";
import { describe, it } from "node:test";
import JSZip from "jszip";
import { extractKeywordsHeuristic, matchKeywordList } from "@/lib/ats/keywords";
import { hasMetric } from "@/lib/ats/score";
import { analyzeCvText } from "@/lib/cv/analyze";
import { applyCvType } from "@/lib/cv/cv-type";
import { extractCv } from "@/lib/cv/extract";
import { MATCH_WEIGHTS, parseMatchDetails, REGULAR_WEIGHTS } from "@/lib/cv/job-match";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";
import { detectSections, extractBullets, hasContactSignal, looksLikeMultiColumn } from "@/lib/cv/sections";

function match(text: string, jobDescription: string, regular = false) {
  return scoreCvAgainstJob({
    text, jobDescription, regular, overallScore: 80, experienceText: detectSections(text).experience.text,
  }).details;
}

describe("job requirements and evidence", () => {
  it("isolates clauses, subject, name, contact, and URL", () => {
    const text = [
      "Rust Martin", "alex@docker.net", "https://github.com/python", "Experience",
      "I used SQL but have never used Java. I plan to learn React. Our team uses Terraform.",
    ].join("\n");
    const result = match(text, "Rust, GitHub, Python, Docker, SQL, Java, React, Terraform");
    assert.deepEqual(result.matchedKeywords, ["SQL"]);
    assert.equal(result.evidence?.find((row) => row.term === "SQL")?.line, 5);
    assert.deepEqual(matchKeywordList(["Finnish", "English"], "I speak English and cannot speak Finnish.").matched, ["English"]);
    assert.equal(matchKeywordList(["technical writing"], "creative writing").matched.length, 0);
  });

  it("keeps levels and durations local to a skill in either order", () => {
    for (const languages of ["English C2, Finnish A1", "Finnish A1 and English C2"]) {
      for (const posting of ["English B1, Finnish C1", "Finnish C1, English B1"]) {
        const items = match("Languages\n" + languages, posting, true).evidence;
        assert.equal(items?.find((row) => row.term === "Finnish")?.note, "Below requested language level");
        assert.equal(items?.find((row) => row.term === "English")?.credit, 1);
      }
    }
    for (const sentence of ["Worked with Java for 8 years, Python for 1 month", "Python for 1 month and Java for 8 years"]) {
      const result = match("Experience\n" + sentence, "Python for 5 years, Java for 2 years");
      assert.equal(result.evidence?.find((row) => row.term === "Python")?.note, "Below requested duration");
      assert.equal(result.evidence?.find((row) => row.term === "Java")?.credit, 1);
    }
  });

  it("resolves shared exclusions and repeated terms, then resumes after team context", () => {
    for (const jd of ["Python and SQL not required", "Python, SQL are not required", "Required: Python and SQL not required"]) {
      assert.equal(match("Skills\nJava", jd).score, null);
    }
    for (const jd of ["Requirements: Python, Docker. Docker is not required.",
      "Docker is not required. Requirements: Docker, Python.", "About us\nOur team uses Java.\nPython is required."]) {
      assert.deepEqual(extractKeywordsHeuristic(jd), ["Python"]);
    }
  });

  it("recovers repeated two- and three-word skills without counting lists, exclusions or context", () => {
    for (const term of ["Data visualization", "Cash management", "Office management", "Cloud architecture", "Cloud data management"]) {
      const posting = "Requirements:\n" + term + "\nWe use " + term + " every day.";
      const supported = match("Skills\n" + term, posting, true);
      assert.equal(supported.score, 100, term);
      assert.deepEqual(supported.matchedKeywords.map((s) => s.toLowerCase()), [term.toLowerCase()]);
      assert.equal(supported.evidence?.[0].priority, "required");
      const missing = match("Skills\nPython", posting, true);
      assert.deepEqual(missing.missingKeywords, supported.matchedKeywords);
      assert.equal(missing.score, 0);
      assert.deepEqual(extractKeywordsHeuristic(posting + " " + term + " is not required."), []);
      assert.deepEqual(extractKeywordsHeuristic("About us\n" + term + "\n" + term), []);
      assert.deepEqual(extractKeywordsHeuristic("About us\n" + term + "\nRequirements:\n" + term), []);
    }
    assert.deepEqual(extractKeywordsHeuristic("Python SQL, Docker\nPython SQL, Docker"), ["Docker", "Python", "SQL"]);
  });

  it("skips generic development and keeps excluded skills out of manual review", () => {
    assert.equal(match("Skills\nPython", "Development of tools").score, null);
    assert.deepEqual(extractKeywordsHeuristic("Web development"), ["Web Development"]);
    const details = match("Skills\nPython", "Docker is not required. Requirements: Docker, Python, Zapworks.");
    assert.deepEqual(details.missingKeywords, []);
    assert.deepEqual(details.review, ["Zapworks"]);
  });

  it("separates positive work from plans and denials", () => {
    for (const phrase of ["Built a Python ETL pipeline without Docker", "Built Python tools and want to learn Docker"]) {
      assert.deepEqual(match("Projects\n" + phrase, "Python, Docker").matchedKeywords, ["Python"]);
    }
    assert.equal(match("Skills\nI am learning Python", "Python", true).score, 0);
    assert.deepEqual(match("alex@example.org\nRust Martin\nExperience\nI sold fruit", "Rust").matchedKeywords, []);
  });

  it("weights priorities, ignores exclusions and does not lose late mandatory skills", () => {
    const text = "Projects\nDesigned a mobile app with Figma.";
    for (const regular of [true, false]) {
      const first = match(text, "Must have: Figma. Nice to have: Kotlin.", regular);
      const second = match(text, "Must have: Kotlin. Nice to have: Figma.", regular);
      assert.ok(first.score != null && second.score != null && first.score > second.score);
      assert.deepEqual(first.weights, regular ? REGULAR_WEIGHTS : MATCH_WEIGHTS);
      if (regular) assert.equal(first.score, first.breakdown.keywords);
      const no = match(text, "Figma required and Kotlin is not required.\nBenefits\nFree English classes.", regular);
      assert.deepEqual(no.missingKeywords, []);
    }
    const list = "PHP, HTML, AWS, CSS, Java, Vue, Bash, Redis, Python, Kotlin, React, C++, C#, Excel, Git, SQL, Docker, Jenkins, Kafka, GraphQL, Azure, Swift, Flask, FastAPI, Angular, Jest";
    assert.equal(extractKeywordsHeuristic(list).length, 26);
    assert.deepEqual(extractKeywordsHeuristic("Python Docker Python Docker"), extractKeywordsHeuristic("Python\nDocker"));
  });

  it("credits project and volunteer work but does not infer a minimum tenure", () => {
    const jd = "Requirements: Python. At least 3 years of experience.";
    const combined = match("Experience\nWorked with Python and SQL for 2 months.", "Required: Python, SQL. At least 3 years of experience.");
    assert.deepEqual(combined.evidence?.map((row) => row.credit), [0.5, 0.5]);
    const project = match("Hackathons\nBuilt a Python calendar.", jd);
    const other = match("Projects\nBuilt a Java calendar.", jd);
    assert.ok(project.breakdown.experience > other.breakdown.experience);
    assert.equal(project.evidence?.[0].note, "Duration unclear");
    const volunteer = match("Volunteer Experience\nBuilt Python calendars for 4 years.", jd);
    assert.ok(volunteer.breakdown.keywords > project.breakdown.keywords);
    assert.equal(volunteer.evidence?.[0].section, "Volunteer Experience");
  });

  it("distinguishes no estimate from zero coverage and accepts stored v2 details", () => {
    const text = "Skills\nPHP";
    assert.equal(match(text, ".").score, null);
    assert.equal(match(text, "Docker is not required").score, null);
    assert.equal(match("", "PHP").score, null);
    const unmatched = match(text, "Required: Python, ElixirLang", true);
    assert.equal(unmatched.score, 0);
    assert.deepEqual(unmatched.review, ["ElixirLang"]);
    const old = { ...unmatched, version: 2, weights: MATCH_WEIGHTS, evidence: undefined, review: undefined };
    assert.equal(parseMatchDetails(JSON.parse(JSON.stringify(old)))?.score, 0);
  });
});

describe("CV text and layout", () => {
  it("does not mistake versions, dates or placeholders for outcomes", () => {
    for (const sample of ["S3", "AES-256", "React 19", "v2.5", "[X%]", "[#]", "2024–2026"]) {
      assert.equal(hasMetric(sample), false, sample);
    }
    assert.ok(hasMetric("Saved 17% on hosting."));
    assert.ok(hasContactSignal("+358 40 444 2222"));
    assert.equal(hasContactSignal("2020 - 2026"), false);
    assert.equal(detectSections("Contact\nSummary\nSkills\nReact").summary.found, false);
    const line = "• Built a reporting service for 25 volunteers.";
    const once = analyzeCvText("Projects\n" + line);
    const many = analyzeCvText("Projects\n" + (line + "\n").repeat(50));
    assert.equal(once.overallScore, many.overallScore);
  });

  it("keeps new list items and headings apart while joining wrapped results", () => {
    const bullets = extractBullets("• Created reports for\n25 teams.\n• Shipped tools\nEducation\nCollege");
    assert.deepEqual(bullets.map((item) => item.text), ["Created reports for 25 teams.", "Shipped tools"]);
  });

  it("detects Word lists and contact regions without treating the header as job history", async () => {
    const zip = new JSZip();
    const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
    zip.file("word/header1.xml", '<w:hdr ' + ns + '><w:p><w:r><w:t>hi@python.org</w:t></w:r></w:p></w:hdr>');
    zip.file("word/numbering.xml", '<w:numbering ' + ns + '><w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="3"><w:abstractNumId w:val="2"/></w:num></w:numbering>');
    zip.file("word/document.xml", '<w:document ' + ns + '><w:body><w:p><w:r><w:t>Rust Martin</w:t></w:r></w:p><w:p><w:r><w:t>Experience</w:t></w:r></w:p>' +
      '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr></w:pPr>' +
      '<w:r><w:t>Created an Excel workbook</w:t></w:r></w:p></w:body></w:document>');
    const cv = await extractCv("test.docx", await zip.generateAsync({ type: "uint8array" }));
    assert.ok(cv.ok);
    assert.equal(extractBullets(cv.document.text).length, 1);
    assert.ok(detectSections(cv.document.text).contact.found);
    assert.deepEqual(match(cv.document.text, "Python, Excel, Rust").matchedKeywords, ["Excel"]);
  });

  it("recognizes multilingual headings and distinguishes unsupported script from a scan", () => {
    for (const heading of ["Tiivistelmä", "Sammanfattning", "Tóm tắt"]) {
      assert.equal(detectSections(heading + "\nStudent").summary.found, true);
    }
    const readable = analyzeCvText("软件开发工程师");
    assert.ok(readable.issues.some(({ code }) => code === "language_support"));
    assert.ok(!readable.issues.some(({ code }) => code === "no_text"));
    assert.equal(analyzeCvText("").issues[0].code, "no_text");
  });

  it("distinguishes dates from independent columns on different page widths", () => {
    for (const width of [400, 900]) {
      const rows = Array.from({ length: 7 }, (_, y) => ({ x: width * 0.1, y, text: "Store assistant" }));
      const dates = rows.map(({ y }) => ({ x: width * 0.52, y, text: String(2019 + y) }));
      assert.equal(looksLikeMultiColumn([...rows, ...dates], width), false);
      const stream = dates.map((item) => ({ ...item, text: "• Automated data entry with Excel" }));
      assert.equal(looksLikeMultiColumn([...rows, ...stream], width), true);
    }
  });

  it("uses the chosen Tech checklist on a service CV", () => {
    const service = analyzeCvText("Experience\nBarista at a cafe\nSkills\nEspresso", { hasTable: true });
    const tech = applyCvType(service, "TECH");
    assert.ok(tech.overallDetails?.fixes.some((fix) => fix.id === "section:projects"));
    assert.ok(tech.issues.some((issue) => issue.code === "tables_or_odd_characters"));
  });
});

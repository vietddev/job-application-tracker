import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finnishTokens } from "@/lib/ats/finnish";
import { extractKeywordsHeuristic } from "@/lib/ats/keywords";
import { tokenize } from "@/lib/ats/text";
import { scoreCvAgainstJob } from "@/lib/cv/score-jd";

describe("Finnish word forms", () => {
  it("reduces case endings and compounds to base words", () => {
    assert.deepEqual(tokenize("suomen kielen taito"), ["suomi", "kieli", "taito"]);
    assert.deepEqual(tokenize("viikonloppuvuorot"), ["viikonloppu", "vuoro"]);
    assert.deepEqual(tokenize("siivouskokemus"), ["siivous", "kokemus"]);
    assert.deepEqual(tokenize("kotisiivousta"), ["koti", "siivous"]);
    assert.deepEqual(tokenize("kassatyöstä"), ["kassa", "tyo"]);
    assert.deepEqual(tokenize("hygieniapassin"), ["hygieniapassi"]);
  });

  it("leaves English and unknown words alone", () => {
    assert.deepEqual(tokenize("Development cleaning experience"), ["development", "cleaning", "experience"]);
    assert.deepEqual(finnishTokens("kassandra"), ["kassandra"]);
    assert.deepEqual(finnishTokens("typescript"), ["typescript"]);
  });

  it("reads requirements from a Finnish cleaning ad", () => {
    const keywords = extractKeywordsHeuristic(
      "Haemme siivoojaa. Vaatimukset: siivouskokemus, suomen kielen taito, ajokortti, täsmällisyys. Työ sisältää kotisiivousta. Viikonloppuvuoroja.",
    );
    for (const expected of ["Cleaning", "Finnish", "Driving Licence", "Punctuality", "Weekends"]) {
      assert.ok(keywords.includes(expected), `${expected} in ${keywords.join(", ")}`);
    }
  });

  it("matches an English CV against a Finnish ad", () => {
    const cv =
      "Barista\nEXPERIENCE\nBarista at Robert's Coffee: espresso, customer service, cash register, cleaning.\nEDUCATION\nHygiene passport\nLANGUAGES\nFinnish (basic), English\nAvailable weekends";
    const result = scoreCvAgainstJob({
      text: cv,
      experienceText: cv,
      overallScore: 0,
      regular: true,
      jobDescription:
        "Kahvila hakee baristaa. Vaatimukset: hygieniapassi, kokemus asiakaspalvelusta ja kassatyöstä. Suomen kielen taito. Viikonloppuvuorot.",
    });
    for (const expected of ["Finnish", "Weekends", "Customer Service", "Cash Handling", "Hygiene Passport"]) {
      assert.ok(result.details.matchedKeywords.includes(expected), expected);
    }
    assert.ok(result.details.score != null && result.details.score >= 70, String(result.details.score));
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Sanux sends the text typed into its chat to Google's Gemini API. App Review
 * rejected the app on 2026-12-16 under 5.1.1(i) and 5.1.2(i): the privacy
 * policy must say what is sent, to whom, how and why, and confirm that the
 * third party gives the same or equal protection. The December 2 text said the
 * opposite ("This Policy does not represent that all Sanux submissions receive
 * paid-service protections"). Billing is on for the Gemini project (Adam,
 * 2026-12-16), so Google's paid-service terms apply to every request: no use
 * to improve Google's products, Google as data processor, 55-day abuse log.
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file: string) => readFileSync(`${root}${file}`, "utf8").replace(/\s+/g, " ");
const policy = read("app/privacy-policy/policy.md");
const terms = read("app/terms-of-service/terms.md");
const section17 = policy.slice(policy.indexOf("## 17. Sanux"), policy.indexOf("## 18. "));

describe("Sanux disclosure (App Review 5.1.1(i), 5.1.2(i))", () => {
  it("finds Privacy Policy section 17", () => {
    expect(section17.length).toBeGreaterThan(2000);
  });

  it("names who receives the text: Google, on its paid Gemini API, as our data processor", () => {
    for (const phrase of [
      "Google LLC's Gemini API",
      "Sanux uses Google's paid Gemini API service",
      "active billing account",
      "Google does not use Sanux prompts or responses to improve its products",
      "as our data processor",
      "Google Data Processing Addendum for Products Where Google is a Data Processor",
    ]) {
      expect(section17).toContain(phrase);
    }
  });

  it("confirms Google gives the same or equal protection", () => {
    expect(section17).toContain("confirm that they give Sanux content the same or equal protection as this Policy");
  });

  it("says what is sent, what is not, and that nothing goes before the notice is accepted", () => {
    for (const phrase of [
      "the conversation text you enter",
      "No message is sent to Gemini until you select Continue",
      "We do not automatically include your account name, email, account identifier, location",
    ]) {
      expect(section17).toContain(phrase);
    }
  });

  it("states Google's retention and human review of flagged content", () => {
    expect(section17).toContain("retains prompts, context, and outputs for 55 days");
    expect(section17).toContain("authorized Google employees may review it");
  });

  it("links Google's current Gemini API terms, usage policy and data processing terms", () => {
    for (const url of [
      "https://aistudio.google.com/docs/terms",
      "https://aistudio.google.com/docs/usage-policies",
      "https://business.safety.google/processorterms/",
    ]) {
      expect(section17).toContain(url);
    }
  });

  it("neither document hedges on Google's protections any more", () => {
    for (const doc of [policy, terms]) {
      expect(doc).not.toMatch(
        /Unpaid Services|does not represent that all Sanux submissions|do not promise paid-service protections|possible product improvement|separate uses and retention/i,
      );
    }
  });

  it("the Terms describe Google's processing the same way", () => {
    for (const phrase of [
      "Sanux uses Google's paid Gemini API",
      "as our data processor",
      "does not use them to improve its products",
      "keeps them for 55 days",
    ]) {
      expect(terms).toContain(phrase);
    }
  });
});

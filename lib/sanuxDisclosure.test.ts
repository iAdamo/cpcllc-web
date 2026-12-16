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

  it("states what the data processing addendum commits Google to, citing only clauses it contains", () => {
    for (const phrase of [
      "Google processes the content to provide the service to us and follows our instructions",
      "technical and organizational security measures",
      "requires its personnel to keep it confidential",
      "remains responsible for any subprocessor it uses",
      "Google's Gemini API terms add that Google logs prompts and responses for a limited period",
    ]) {
      expect(section17).toContain(phrase);
    }
  });

  it("confirms Google gives the same or equal protection and names the one practice we do not control", () => {
    expect(section17).toContain("confirm that they give Sanux content the same or equal protection as this Policy");
    expect(section17).toContain("The one practice we do not control is Google's 55-day abuse-monitoring log");
  });

  it("says every use we make of the text, and that we keep none of it", () => {
    for (const phrase of [
      "We use Sanux text only to get an answer from Google and show it to you in the chat",
      "We do not use it for advertising, profiling, marketplace ranking, or training our own models",
      "our error records do not include the conversation text",
    ]) {
      expect(section17).toContain(phrase);
    }
  });

  it("the recipients list, retention list and section 5.16 agree with section 17", () => {
    for (const phrase of [
      "**Google Gemini API.** Receives Sanux conversation context through our server after the separate notice is accepted, as our data processor under Google's paid-service terms",
      "Google receives submitted context and responses as our data processor and keeps them for 55 days",
      "how Google processes it for us.",
    ]) {
      expect(policy).toContain(phrase);
    }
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
    expect(section17).toContain("authorized Google employees may assess it");
    expect(section17).toContain("Google's copies can remain for that period after you close the chat or delete a Companies Center account");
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

  it("neither document hedges on Google's protections or links Google's old terms page", () => {
    for (const doc of [policy, terms]) {
      expect(doc).not.toMatch(
        /Unpaid Services|does not represent that all Sanux submissions|do not promise paid-service protections|possible product improvement|separate uses and retention/i,
      );
      // ai.google.dev/gemini-api/terms now redirects to aistudio.google.com/docs/terms.
      expect(doc).not.toContain("ai.google.dev");
    }
  });

  it("section 17.4 makes no blanket 'do not submit personal information' statement (17.7 lists what not to submit)", () => {
    const s174 = section17.slice(section17.indexOf("### 17.4"), section17.indexOf("### 17.5"));
    expect(s174.length).toBeGreaterThan(500);
    expect(s174).not.toMatch(/do not submit/i);
    expect(section17).toContain("Do not submit passwords, payment credentials, identity documents");
  });

  it("the Terms describe Google's processing the same way", () => {
    for (const phrase of [
      "Sanux uses Google's paid Gemini API",
      "as our data processor",
      "does not use them to improve its products",
      "keeps them for 55 days",
      "authorized Google employees may review flagged content",
      "Deleting your account does not erase Google's copies before that period ends",
      "https://aistudio.google.com/docs/terms",
    ]) {
      expect(terms).toContain(phrase);
    }
  });

  it("neither document uses an em dash (house style)", () => {
    for (const doc of [policy, terms]) expect(doc).not.toContain("\u2014");
  });
});

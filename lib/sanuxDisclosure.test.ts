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
 * What we send matches the API: cpcllc-backend src/modules/ai/ai-prompt.ts
 * (MAX_MESSAGES 20, MAX_CHARS 4000) and ai.service.ts (https endpoint).
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file: string) => readFileSync(`${root}${file}`, "utf8").replace(/\s+/g, " ");
const policy = read("app/privacy-policy/policy.md");
const terms = read("app/terms-of-service/terms.md");
const between = (doc: string, from: string, to: string) => {
  const start = doc.indexOf(from);
  const end = doc.indexOf(to, start + 1);
  return start < 0 || end < 0 ? "" : doc.slice(start, end);
};
const section17 = between(policy, "## 17. Sanux", "## 18. ");
const section174 = between(section17, "### 17.4", "### 17.5");
const terms26 = between(terms, "## 26. Sanux", "## 27. ");
const EM_DASH = String.fromCharCode(0x2014);
const BANNED =
  /\b(delve|crucial|robust|comprehensive|nuanced|multifaceted|furthermore|moreover|pivotal|landscape|tapestry|underscore|foster|showcase|intricate|vibrant|fundamental|significant|interplay)\b/i;

const expectAll = (doc: string, phrases: string[]) => {
  for (const phrase of phrases) expect(doc).toContain(phrase);
};

describe("Sanux disclosure (App Review 5.1.1(i), 5.1.2(i))", () => {
  it("finds Privacy Policy section 17 with all seven subsections, and Terms section 26", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(section17).toContain(`### 17.${n} `);
    // A renamed heading would empty these slices and pass every "not" check below.
    expect(section174.length).toBeGreaterThan(1000);
    expect(terms26.length).toBeGreaterThan(1000);
  });

  it("names who receives the text: Google, on its paid Gemini API, as our data processor", () => {
    expectAll(section17, [
      "Google LLC's Gemini API",
      "Sanux uses Google's paid Gemini API service",
      "active billing account",
      "Google does not use Sanux prompts or responses to improve its products",
      "as our data processor",
      "Google Data Processing Addendum for Products Where Google is a Data Processor",
    ]);
  });

  it("states what the data processing addendum commits Google to, and attributes logging to the Gemini terms", () => {
    expectAll(section174, [
      "Under that addendum, Google processes the content to provide the service to us and follows our instructions except where law requires otherwise",
      "technical and organizational security measures",
      "requires its personnel to keep it confidential",
      "remains responsible for any subprocessor it uses",
      "Google's Gemini API terms add that Google logs prompts and responses for a limited period, solely for detecting and preventing violations of its Prohibited Use Policy, to keep its services safe and secure, and for any required legal or regulatory disclosures",
    ]);
  });

  it("confirms the same or equal protection and lists every practice Google controls", () => {
    expectAll(section174, [
      "confirm that they give Sanux content the same or equal protection as this Policy",
      "Google controls these practices, and each is described in this Section: its 55-day abuse-monitoring log, review of flagged content by authorized Google employees, use of logged content to train only the models that enforce its policies, disclosures it must make by law, and transient storage or caching in any country where Google or its agents maintain facilities",
    ]);
    expect(section17).not.toContain("The one practice we do not control");
    // Gemini terms, Paid Services: other data stays under Google's controller terms.
    expect(section174).toContain(
      "Google treats other information it collects while providing the paid service to us, such as our account information and settings, billing history, and usage details like token counts, under its Controller-Controller Data Protection Terms and its privacy policy",
    );
  });

  it("says exactly what each request carries and how it travels", () => {
    expectAll(section17, [
      "the conversation text you enter, together with Sanux's earlier replies in the same chat",
      "each request includes up to the 20 most recent messages, each up to 4,000 characters",
      "Requests travel from Companies Center's server to Google over an encrypted connection",
      "Google receives our server's network address, not your device's",
      "We do not automatically include your account name, email, account identifier, location",
    ]);
    expect(section17).not.toContain("relevant earlier assistant responses");
  });

  it("asks permission first and says how long the permission record lasts", () => {
    expectAll(section17, [
      "The app and website send no message to Gemini until you select Continue",
      "We record the notice version and acceptance time on your account, or locally on your device if you are a guest",
      "Turning Sanux off removes the account record (Section 17.6)",
      "An updated notice requires a new acceptance before further submissions",
      "This withdraws the recorded acceptance and blocks further assistant requests from that account",
    ]);
  });

  it("says every use we make of the text, and that we keep none of it", () => {
    expectAll(section17, [
      "We use Sanux text only to get an answer from Google and show it to you in the chat",
      "We do not use it for advertising, profiling, marketplace ranking, or training our own models",
      "our error records do not include the conversation text",
      "Companies Center does not save Sanux prompts or responses in its application database",
    ]);
  });

  it("states Google's retention, its purposes, and human review of flagged content", () => {
    expectAll(section17, [
      "retains prompts, context, and outputs for 55 days to detect and prevent violations of its Prohibited Use Policy and for any required legal or regulatory disclosures",
      "authorized Google employees may assess it",
      "Google's copies can remain for that period after you close the chat or delete a Companies Center account",
    ]);
  });

  it("the recipients list, retention list and section 5.16 carry the same caveats as section 17", () => {
    expectAll(policy, [
      "**Google Gemini API.** Receives Sanux conversation context through our server after the separate notice is accepted, as our data processor under Google's paid-service terms",
      "Google keeps it for 55 days for abuse monitoring and legal disclosures, authorized Google employees may review flagged content, and logged content trains no models other than those that enforce Google's policies (Section 17)",
      "Google receives submitted context and responses as our data processor and keeps them for 55 days for abuse monitoring and legal disclosures (Section 17)",
      "The AI-consent version and time are kept on the account, or on a guest's device, and are not conversation content; turning Sanux off removes the account record",
      "Section 17 explains how Google processes Sanux content for us as our data processor",
      "how Google processes it for us, and Google's 55-day abuse-monitoring log.",
    ]);
  });

  it("links Google's current Gemini API terms, usage policy and data processing terms", () => {
    expectAll(section17, [
      "https://aistudio.google.com/docs/terms",
      "https://aistudio.google.com/docs/usage-policies",
      "https://business.safety.google/processorterms/",
    ]);
  });

  it("neither document hedges on Google's protections or links Google's old terms page", () => {
    for (const doc of [policy, terms]) {
      expect(doc).not.toMatch(
        /Unpaid Services|does not represent that all Sanux submissions|do not promise paid-service protections|possible product improvement|product and model improvement|separate uses and retention|Paid Services terms exclude|where its applicable service terms permit|separate AI uses|Google's own (AI )?uses/i,
      );
      // ai.google.dev/gemini-api/terms now redirects to aistudio.google.com/docs/terms.
      expect(doc).not.toContain("ai.google.dev");
    }
    // "unpaid" elsewhere can mean an unpaid invoice; in the Sanux sections it means Google's free tier.
    for (const part of [section17, terms26]) expect(part).not.toMatch(/\bunpaid\b/i);
  });

  it("section 17.4 makes no blanket 'do not submit personal information' statement (17.7 lists what not to submit)", () => {
    expect(section174).not.toMatch(/do not submit/i);
    expect(section17).toContain("Do not submit passwords, payment credentials, identity documents");
  });

  it("the Terms describe Google's processing the same way", () => {
    expectAll(terms26, [
      "Sanux uses Google's paid Gemini API",
      "The app and website send nothing to Gemini until you select Continue",
      "together with Sanux's earlier replies in the same chat (up to the 20 most recent messages, each up to 4,000 characters), through its server to Google",
      "Google processes submissions as our data processor and does not use them to improve its products",
      "Google keeps them for 55 days to detect abuse and meet legal disclosure requirements",
      "authorized Google employees may review flagged content",
      "Google trains no models on them other than those that enforce its policies",
      "Deleting your account does not erase Google's copies before that period ends",
      "https://aistudio.google.com/docs/terms",
    ]);
  });

  it("the Terms make no promise the Privacy Policy narrows, and nothing says deletion clears the consent record", () => {
    expect(terms26).not.toContain("relevant earlier");
    expect(terms26).not.toContain("Nothing is sent to Gemini");
    // Account deletion anonymizes the user record but does not clear
    // aiConsentVersion/aiConsentAt (cpcllc-backend deactivation), so no text
    // may say deletion removes it until the code does.
    for (const doc of [policy, terms]) expect(doc).not.toMatch(/(consent|account) record[^.]*(until|when)[^.]*delete/i);
  });

  it("both documents carry the same Last Updated date", () => {
    const date = (doc: string) => /\*\*Last Updated:\*\* ([A-Z][a-z]+ \d{1,2}, 20\d\d)/.exec(doc)?.[1];
    expect(date(policy)).toBeDefined();
    expect(date(policy)).toBe(date(terms));
  });

  it("house style: no em dash in either document, no banned words in the Sanux sections", () => {
    for (const doc of [policy, terms]) expect(doc).not.toContain(EM_DASH);
    for (const part of [section17, terms26]) expect(part).not.toMatch(BANNED);
  });
});

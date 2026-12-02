import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * Companies Center sells no plan, membership or subscription (2026-12-02).
 * The Terms and Privacy Policy described "Companies Center Pro" as sold on
 * the website through Stripe Checkout, which nobody could buy, which the app
 * and Sanux say doesn't exist, and which App Review reads as a paid tier
 * sold outside in-app purchase. "Pro" may appear only where the text says it
 * is not offered. A real paid tool returns with its own reviewed wording and
 * an update to this test.
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const docs = {
  terms: readFileSync(`${root}app/terms-of-service/terms.md`, "utf8"),
  privacy: readFileSync(`${root}app/privacy-policy/policy.md`, "utf8"),
};
// Paragraphs, so a sentence wrapped over two lines is checked whole.
const paragraphs = (md: string) => md.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " "));

describe.each(Object.entries(docs))("the %s", (_name, md) => {
  it('mentions "Pro" only to say it is not offered', () => {
    const offenders = paragraphs(md).filter((p) => /\bPro\b/.test(p) && !/Pro, a prepaid [^.]*(is not offered|cannot be purchased)/.test(p));
    expect(offenders).toEqual([]);
  });

  it("describes no checkout, processor or prepaid purchase as available", () => {
    for (const p of paragraphs(md)) {
      expect(p, p.slice(0, 80)).not.toMatch(/Stripe|hosted checkout|sold through the website|prepaid period through/i);
    }
  });

  it("promises no referral reward today", () => {
    expect(md.replace(/\s+/g, " ")).not.toMatch(/earn promotional Pro time|attribute rewards|record rewards/i);
  });
});

it("both say plainly that nothing is sold", () => {
  expect(docs.terms.replace(/\s+/g, " ")).toMatch(/Companies Center does not currently offer any paid plan, membership, subscription, or paid tool/);
  expect(docs.privacy.replace(/\s+/g, " ")).toMatch(/Companies Center does not currently sell any plan, membership, subscription, or paid tool/);
});

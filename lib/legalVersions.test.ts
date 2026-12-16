import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readLegalDoc } from "@/lib/legalDoc";
import type { AdminTerms } from "@/axios/terms";
import {
  isWebsitePolicy,
  publishPlan,
  publishRequest,
  websiteVersions,
  withPublished,
  WEBSITE_POLICIES,
} from "@/lib/legalVersions";

/**
 * Admin > Terms publishes the Privacy Policy and Terms of Service under the
 * Last Updated date the website shows, never a typed label. Until 2026-12-16
 * the admin typed any label ("e.g. v1.1"), so a published version could name
 * text the website did not show, and the Terms repeated their own date in the
 * arbitration clause (Section 39.11).
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file: string) => readFileSync(`${root}${file}`, "utf8");
const DATE = /^[A-Z][a-z]+ \d{1,2}, 20\d\d$/;

describe("website policy versions", () => {
  it("are the Last Updated dates of the files the policy pages render", () => {
    const versions = websiteVersions(read);
    expect(Object.keys(versions).sort()).toEqual(["privacy", "service"]);
    for (const type of ["privacy", "service"] as const) {
      expect(versions[type]).toBe(readLegalDoc(read(WEBSITE_POLICIES[type].file)).lastUpdated);
      expect(versions[type]).toMatch(DATE);
    }
  });

  it("point at the pages the policy routes serve", () => {
    expect(WEBSITE_POLICIES.privacy.file).toBe("app/privacy-policy/policy.md");
    expect(WEBSITE_POLICIES.service.file).toBe("app/terms-of-service/terms.md");
    expect(read("app/privacy-policy/page.tsx")).toContain(WEBSITE_POLICIES.privacy.file);
    expect(read("app/terms-of-service/page.tsx")).toContain(WEBSITE_POLICIES.service.file);
    expect(WEBSITE_POLICIES.privacy.url).toBe("https://companiescenter.com/privacy-policy");
    expect(WEBSITE_POLICIES.service.url).toBe("https://companiescenter.com/terms-of-service");
  });

  it("leave out a document with no Last Updated line rather than invent one", () => {
    const versions = websiteVersions((file) =>
      file === WEBSITE_POLICIES.privacy.file ? "# Privacy\n\nNo date here." : "**Last Updated:** May 1, 2027\n\nText",
    );
    expect(versions).toEqual({ service: "May 1, 2027" });
  });

  // The standalone server image ships no .md files: a per-request render of
  // /admin would throw ENOENT and take the admin console down.
  it("the admin page reads them only when the site is built", () => {
    const page = read("app/admin/page.tsx");
    expect(page).toMatch(/^export const dynamic = "force-static";$/m);
    expect(page).toContain("websiteVersions(");
    expect(page).toContain("<AdminDashboard websiteVersions={versions} />");
    // Inside the component, so loading the module never reads a file.
    expect(page.indexOf("websiteVersions((file)")).toBeGreaterThan(page.indexOf("export default function AdminPage"));
  });
});

describe("what Admin > Terms can publish", () => {
  const website = { privacy: "December 16, 2026", service: "December 16, 2026" };

  it("offers the website's text when users accept an older or hand-typed version", () => {
    expect(publishPlan("privacy", website, "v1.0")).toEqual({
      kind: "publish",
      version: "December 16, 2026",
      replaces: "v1.0",
    });
    expect(publishPlan("service", website, "December 2, 2026")).toEqual({
      kind: "publish",
      version: "December 16, 2026",
      replaces: "December 2, 2026",
    });
  });

  it("offers the website's text when nothing is published yet", () => {
    expect(publishPlan("privacy", website, undefined)).toEqual({ kind: "publish", version: "December 16, 2026" });
    expect(publishPlan("privacy", website, "  ")).toEqual({ kind: "publish", version: "December 16, 2026" });
  });

  it("offers nothing when users already accept the text the website shows", () => {
    expect(publishPlan("privacy", website, "December 16, 2026")).toEqual({ kind: "current", version: "December 16, 2026" });
    expect(publishPlan("service", website, " December 16, 2026 ")).toEqual({ kind: "current", version: "December 16, 2026" });
  });

  it("offers nothing when the website text has no date", () => {
    expect(publishPlan("privacy", {}, "v1.0")).toEqual({ kind: "undated" });
  });

  it("lets the admin type the version only for a policy the website does not show", () => {
    expect(publishPlan("payments", website, "v1.0")).toEqual({ kind: "typed" });
    expect(isWebsitePolicy("payments")).toBe(false);
    expect(isWebsitePolicy("toString")).toBe(false);
    expect(isWebsitePolicy("privacy")).toBe(true);
  });

  it("flags a website date older than the version users accept (a rolled-back text)", () => {
    expect(publishPlan("privacy", { privacy: "December 2, 2026" }, "December 16, 2026")).toEqual({
      kind: "publish",
      version: "December 2, 2026",
      replaces: "December 16, 2026",
      older: true,
    });
    // A legacy label is not a date: never "newer".
    expect(publishPlan("privacy", { privacy: "December 2, 2026" }, "v1.0")).not.toHaveProperty("older");
  });
});

describe("the request Admin > Terms sends", () => {
  const website = { privacy: "December 16, 2026" };

  it("a website policy sends the website's date and page, whatever was typed", () => {
    const plan = publishPlan("privacy", website, "v1.0");
    expect(publishRequest("privacy", plan, { version: "v9", contentUrl: "https://evil.test" })).toEqual({
      termsType: "privacy",
      version: "December 16, 2026",
      contentUrl: "https://companiescenter.com/privacy-policy",
    });
  });

  it("sends nothing when users already accept the text, or the text has no date", () => {
    const typed = { version: "v9", contentUrl: "https://x.test" };
    expect(publishRequest("privacy", publishPlan("privacy", website, "December 16, 2026"), typed)).toBeNull();
    expect(publishRequest("service", publishPlan("service", website, "v1.0"), typed)).toBeNull();
  });

  it("Payments Terms sends the typed version and URL, trimmed, and needs both", () => {
    const plan = publishPlan("payments", website);
    expect(publishRequest("payments", plan, { version: " v2 ", contentUrl: " https://companiescenter.com/payments " })).toEqual({
      termsType: "payments",
      version: "v2",
      contentUrl: "https://companiescenter.com/payments",
    });
    expect(publishRequest("payments", plan, { version: "v2", contentUrl: " " })).toBeNull();
    expect(publishRequest("payments", plan, { version: "", contentUrl: "https://x.test" })).toBeNull();
  });
});

describe("the active versions after a publish", () => {
  const terms = (termsType: AdminTerms["termsType"], version: string): AdminTerms => ({
    _id: `${termsType}-${version}`,
    termsType,
    version,
    contentUrl: "https://companiescenter.com/x",
    isActive: true,
  });

  it("replace the active version of that policy only, so the same text is not offered again", () => {
    const before = [terms("privacy", "v1.0"), terms("service", "v1.0")];
    const created = terms("privacy", "December 16, 2026");
    const after = withPublished(before, created);
    expect(after).toHaveLength(2);
    expect(after).toContainEqual(created);
    expect(after).toContainEqual(before[1]);
    expect(publishPlan("privacy", { privacy: "December 16, 2026" }, after.find((t) => t.termsType === "privacy")?.version)).toEqual({
      kind: "current",
      version: "December 16, 2026",
    });
  });

  it("work before the list has loaded", () => {
    const created = terms("service", "December 16, 2026");
    expect(withPublished(undefined, created)).toEqual([created]);
  });
});

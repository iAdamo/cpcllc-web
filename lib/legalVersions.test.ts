import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readLegalDoc } from "@/lib/legalDoc";
import { isWebsitePolicy, publishPlan, websiteVersions, WEBSITE_POLICIES } from "@/lib/legalVersions";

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

  it("the admin page reads them from the same files when the site is built", () => {
    const page = read("app/admin/page.tsx");
    expect(page).toContain("websiteVersions(");
    expect(page).toContain("<AdminDashboard websiteVersions={versions} />");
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
});

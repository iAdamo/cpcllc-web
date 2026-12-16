import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { adminKeys } from "@/hooks/admin/adminQueryKeys";
import type { AdminTerms } from "@/axios/terms";
import type { WebsiteVersions } from "@/lib/legalVersions";
import { PlanNotice, TermsView } from "./TermsView";

/**
 * Admin > Terms: the Privacy Policy (the view opens on it) publishes the
 * website's Last Updated date as its version. The admin chooses when, and
 * cannot type a label that names text the website does not show.
 */
const active = (version: string): AdminTerms => ({
  _id: "t1",
  termsType: "privacy",
  version,
  contentUrl: "https://companiescenter.com/privacy-policy",
  isActive: true,
  effectiveFrom: "2026-10-12T00:00:00.000Z",
});

function render(website: WebsiteVersions, terms?: AdminTerms[]) {
  const qc = new QueryClient();
  if (terms) qc.setQueryData(adminKeys.terms, terms);
  return renderToStaticMarkup(
    <QueryClientProvider client={qc}>
      <TermsView websiteVersions={website} />
    </QueryClientProvider>,
  );
}

const publishButton = (html: string) => html.match(/<button[^>]*>Publish new version<\/button>/)?.[0] ?? "";
const website = { privacy: "December 16, 2026", service: "December 16, 2026" };

describe("Admin > Terms", () => {
  it("offers the website's date when users accept an older version, with no field to type one", () => {
    const html = render(website, [active("v1.0")]);
    expect(html).toContain("The website&#x27;s Privacy Policy was last updated December 16, 2026. Users still accept v1.0.");
    expect(html).toContain("New version (the website&#x27;s Last Updated date)");
    expect(html).not.toContain('placeholder="e.g. v1.1"');
    expect(html).toContain('href="https://companiescenter.com/privacy-policy"');
    expect(publishButton(html)).not.toMatch(/ disabled=""/);
  });

  it("offers nothing when users already accept the website's text", () => {
    const html = render(website, [active("December 16, 2026")]);
    expect(html).toContain("Users already accept the Privacy Policy the website shows (last updated December 16, 2026).");
    expect(html).toContain("Nothing new to publish");
    expect(publishButton(html)).toMatch(/ disabled=""/);
  });

  it("waits for the current versions before offering to publish", () => {
    const html = render(website);
    expect(publishButton(html)).toMatch(/ disabled=""/);
  });

  it("explains a website policy with no date instead of publishing a blank version", () => {
    const html = render({}, [active("v1.0")]);
    expect(html).toContain("has no Last Updated date at the top");
    expect(publishButton(html)).toMatch(/ disabled=""/);
  });
});

describe("the notice for each case", () => {
  const notice = (plan: Parameters<typeof PlanNotice>[0]["plan"]) =>
    renderToStaticMarkup(<PlanNotice plan={plan} label="Terms of Service" />);

  it("a first publish", () => {
    expect(notice({ kind: "publish", version: "December 16, 2026" })).toContain(
      "The website&#x27;s Terms of Service was last updated December 16, 2026. No version is published yet.",
    );
  });

  it("Payments Terms, typed by the admin, gets no notice", () => {
    expect(notice({ kind: "typed" })).toBe("");
  });
});

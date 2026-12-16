import type { AdminTerms, PublishTermsInput, TermsType } from "@/axios/terms";
import { readLegalDoc } from "@/lib/legalDoc";

/**
 * Admin > Terms publishes the version of a policy that every user must accept.
 * The Privacy Policy and the Terms of Service are written in this repository
 * and reach the website with a deploy, so their version is the Last Updated
 * date at the top of the text (Terms Section 34), never a label typed in the
 * admin console: a typed label can name text the website does not show, and
 * acceptance records would then point at the wrong text. The admin decides
 * when the website's text becomes the one everyone accepts.
 */
export const WEBSITE_POLICIES = {
  privacy: {
    file: "app/privacy-policy/policy.md",
    url: "https://companiescenter.com/privacy-policy",
  },
  service: {
    file: "app/terms-of-service/terms.md",
    url: "https://companiescenter.com/terms-of-service",
  },
} as const;

export type WebsitePolicy = keyof typeof WEBSITE_POLICIES;

/** Each website policy's Last Updated date, as the deployed text states it. */
export type WebsiteVersions = Partial<Record<WebsitePolicy, string>>;

export function isWebsitePolicy(type: string): type is WebsitePolicy {
  return Object.prototype.hasOwnProperty.call(WEBSITE_POLICIES, type);
}

/** Reads every website policy's Last Updated date; `read` returns a repository file's text. */
export function websiteVersions(read: (file: string) => string): WebsiteVersions {
  const out: WebsiteVersions = {};
  for (const type of Object.keys(WEBSITE_POLICIES) as WebsitePolicy[]) {
    const date = readLegalDoc(read(WEBSITE_POLICIES[type].file)).lastUpdated;
    if (date) out[type] = date;
  }
  return out;
}

export type PublishPlan =
  /** Not written on this website (Payments Terms): the admin names the version and the page. */
  | { kind: "typed" }
  /** The website text has no Last Updated date, so there is no version to publish. */
  | { kind: "undated" }
  /** Users already accept the text the website shows. */
  | { kind: "current"; version: string }
  /** The website shows text users have not been asked to accept. `older`:
   *  its date is before the version users accept now (a rolled-back text). */
  | { kind: "publish"; version: string; replaces?: string; older?: boolean };

/**
 * What Admin > Terms can publish for a policy, given the website's dates and
 * the version users accept now (undefined when none is published).
 */
export function publishPlan(
  type: string,
  website: WebsiteVersions,
  activeVersion?: string,
): PublishPlan {
  if (!isWebsitePolicy(type)) return { kind: "typed" };
  const version = website[type];
  if (!version) return { kind: "undated" };
  const active = activeVersion?.trim();
  if (active === version) return { kind: "current", version };
  if (!active) return { kind: "publish", version };
  // A legacy label ("v1.0") is not a date, so it is never "newer".
  const older = Date.parse(version) < Date.parse(active);
  return older ? { kind: "publish", version, replaces: active, older } : { kind: "publish", version, replaces: active };
}

/**
 * The request Admin > Terms sends, or null when there is nothing to publish.
 * A website policy sends the website's date and page; Payments Terms sends
 * the typed version and URL, both required.
 */
export function publishRequest(
  type: TermsType,
  plan: PublishPlan,
  typed: { version: string; contentUrl: string },
): PublishTermsInput | null {
  if (plan.kind === "typed") {
    const version = typed.version.trim();
    const contentUrl = typed.contentUrl.trim();
    return version && contentUrl ? { termsType: type, version, contentUrl } : null;
  }
  if (plan.kind !== "publish" || !isWebsitePolicy(type)) return null;
  return { termsType: type, version: plan.version, contentUrl: WEBSITE_POLICIES[type].url };
}

/**
 * The active versions once `created` is published: it replaces the active
 * version of its type. Applied to the cache as soon as the publish succeeds,
 * so the view never offers to publish the same text twice while it reloads.
 */
export function withPublished(list: AdminTerms[] | undefined, created: AdminTerms): AdminTerms[] {
  return [...(list ?? []).filter((t) => t.termsType !== created.termsType), created];
}

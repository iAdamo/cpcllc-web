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
  /** The website shows text users have not been asked to accept. */
  | { kind: "publish"; version: string; replaces?: string };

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
  return active ? { kind: "publish", version, replaces: active } : { kind: "publish", version };
}

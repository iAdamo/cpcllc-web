/**
 * The two files that let the app open companiescenter.com links (the share
 * pages in lib/sharePages.ts) instead of the browser:
 * - iOS reads /.well-known/apple-app-site-association (Universal Links);
 * - Android reads /.well-known/assetlinks.json (App Links, autoVerify).
 * Both name the app by its signing identity, from the env:
 *
 *   APPLE_TEAM_ID=4F3MXJJ8PZ
 *   ANDROID_SHA256_FINGERPRINTS=<EAS upload key>,<Play App Signing key>
 *
 * Play Store installs are re-signed by Google, so a link opens a Play install
 * only when the Play App Signing key is listed (Play Console → Test and
 * release → App integrity → App signing → SHA-256); the EAS upload key covers
 * APK installs. Both routes are static: built with the values in .env at
 * `next build` and refreshed at most hourly by the running site (revalidate).
 * After changing either value, rebuild and restart the site.
 *
 * Until 2026-12-02 an unset var served "REPLACE_WITH_..." placeholders, and
 * production did: iOS never opened the app from a link, and Play Console
 * failed all four link paths. Now an unset or malformed value serves nothing
 * for that platform (never a fake id) and the build warns.
 */
import { SHARE_PAGES } from "@/lib/sharePages";

/** The iOS bundle id and the Android package (app.json). */
export const APP_PACKAGE = "com.sanuxtech.companiescenterllc";

/** "AB:CD:..." with 32 bytes, upper case: the form both stores print. */
export const SHA256_FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
/** Apple Developer → Membership → Team ID. */
export const TEAM_ID = /^[A-Z0-9]{10}$/;

type Env = Record<string, string | undefined>;

const unquote = (s: string) => s.trim().replace(/^["']|["']$/g, "").trim();

/** APPLE_TEAM_ID, or null when it is unset or not a Team ID. */
export function appleTeamId(env: Env = process.env): string | null {
  const id = unquote(env.APPLE_TEAM_ID ?? "").toUpperCase();
  return TEAM_ID.test(id) ? id : null;
}

const fingerprintEntries = (env: Env) =>
  (env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(/[\s,]+/)
    .map((s) => unquote(s).toUpperCase())
    .filter(Boolean);

/** ANDROID_SHA256_FINGERPRINTS: comma or space separated, any case; a
 *  malformed entry is dropped rather than served (and the build warns). */
export function androidFingerprints(env: Env = process.env): string[] {
  return [...new Set(fingerprintEntries(env).filter((s) => SHA256_FINGERPRINT.test(s)))];
}

/** Which vars are missing or malformed, for the build warning. A typo in one
 *  fingerprint next to a good one is reported too: Play installs (or EAS
 *  ones) would silently open links in the browser. */
export function appLinksEnvProblems(env: Env = process.env): string[] {
  const problems: string[] = [];
  if (!appleTeamId(env)) problems.push("APPLE_TEAM_ID (iOS links open the browser)");
  if (androidFingerprints(env).length === 0) {
    problems.push("ANDROID_SHA256_FINGERPRINTS (Android links open the browser)");
  }
  const bad = fingerprintEntries(env).filter((s) => !SHA256_FINGERPRINT.test(s));
  if (bad.length > 0 && androidFingerprints(env).length > 0) {
    problems.push(
      `ANDROID_SHA256_FINGERPRINTS has ${bad.length} malformed entr${bad.length === 1 ? "y" : "ies"}, not served (${bad.map((b) => `"${b.slice(0, 11)}…"`).join(", ")}); the installs it signs open links in the browser`,
    );
  }
  return problems;
}

/** apple-app-site-association: every share page opens in the app. */
export function appleAppSiteAssociation(env: Env = process.env) {
  const team = appleTeamId(env);
  return {
    applinks: {
      apps: [],
      details: team
        ? [{ appID: `${team}.${APP_PACKAGE}`, paths: SHARE_PAGES.map((p) => `${p}/*`) }]
        : [],
    },
  };
}

/** assetlinks.json: this site lets the app handle all of its links. */
export function assetLinks(env: Env = process.env) {
  const prints = androidFingerprints(env);
  return prints.length === 0
    ? []
    : [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: {
            namespace: "android_app",
            package_name: APP_PACKAGE,
            sha256_cert_fingerprints: prints,
          },
        },
      ];
}

let warned = false;
/** Once per build: say which platform's links won't open the app. */
export function warnIfAppLinksUnset(env: Env = process.env) {
  const problems = appLinksEnvProblems(env);
  if (warned || problems.length === 0) return;
  warned = true;
  console.warn(`[app links] not set or malformed: ${problems.join("; ")}. See lib/appLinks.ts.`);
}

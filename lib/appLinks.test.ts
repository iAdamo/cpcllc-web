import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  APP_PACKAGE,
  SHA256_FINGERPRINT,
  androidFingerprints,
  appLinksEnvProblems,
  appleAppSiteAssociation,
  appleTeamId,
  assetLinks,
} from "@/lib/appLinks";
import { SHARE_PAGES } from "@/lib/sharePages";

/**
 * Regression (2026-12-02): with APPLE_TEAM_ID and ANDROID_SHA256_FINGERPRINTS
 * unset on the server, production served "REPLACE_WITH_APPLE_TEAM_ID" and
 * "REPLACE_WITH_SHA256_FINGERPRINTS". No link opened the app on iOS, and Play
 * Console failed all four paths. Values below are made-up samples.
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const TEAM = "AB12CD34EF";
const KEY_A = Array.from({ length: 32 }, (_, i) => (i + 16).toString(16).toUpperCase()).join(":");
const KEY_B = Array.from({ length: 32 }, (_, i) => (255 - i).toString(16).toUpperCase()).join(":");

afterEach(() => vi.unstubAllEnvs());

describe("app link env values", () => {
  it("Team ID: trimmed, unquoted, upper-cased; anything else is no Team ID", () => {
    expect(appleTeamId({ APPLE_TEAM_ID: TEAM })).toBe(TEAM);
    expect(appleTeamId({ APPLE_TEAM_ID: ` "${TEAM.toLowerCase()}" ` })).toBe(TEAM);
    for (const bad of [undefined, "", "REPLACE_WITH_APPLE_TEAM_ID", "AB12CD34E", "AB12CD34EF1", "AB12-D34EF"]) {
      expect(appleTeamId({ APPLE_TEAM_ID: bad }), String(bad)).toBeNull();
    }
  });

  it("fingerprints: comma or space separated, any case, quotes and duplicates removed", () => {
    expect(androidFingerprints({ ANDROID_SHA256_FINGERPRINTS: KEY_A })).toEqual([KEY_A]);
    expect(
      androidFingerprints({ ANDROID_SHA256_FINGERPRINTS: ` "${KEY_A.toLowerCase()}",${KEY_B}  ${KEY_A}` }),
    ).toEqual([KEY_A, KEY_B]);
  });

  it("a malformed fingerprint is dropped, never served", () => {
    for (const bad of [
      "REPLACE_WITH_SHA256_FINGERPRINT",
      KEY_A.replace(/:/g, ""), // no colons
      KEY_A.slice(3), // 31 bytes
      `${KEY_A}:00`, // 33 bytes
    ]) {
      expect(androidFingerprints({ ANDROID_SHA256_FINGERPRINTS: bad }), bad).toEqual([]);
    }
    expect(androidFingerprints({ ANDROID_SHA256_FINGERPRINTS: `nope,${KEY_B}` })).toEqual([KEY_B]);
    expect(androidFingerprints({})).toEqual([]);
  });

  it("the build warning names exactly what is missing", () => {
    expect(appLinksEnvProblems({ APPLE_TEAM_ID: TEAM, ANDROID_SHA256_FINGERPRINTS: KEY_A })).toEqual([]);
    expect(appLinksEnvProblems({})).toHaveLength(2);
    expect(appLinksEnvProblems({ APPLE_TEAM_ID: TEAM })[0]).toMatch(/^ANDROID_SHA256_FINGERPRINTS/);
  });

  it("a typo in one fingerprint next to a good one is not served, and warned about", () => {
    const typo = KEY_B.slice(0, -1); // one character short
    const env = { APPLE_TEAM_ID: TEAM, ANDROID_SHA256_FINGERPRINTS: `${KEY_A},${typo}` };
    expect(androidFingerprints(env)).toEqual([KEY_A]);
    const problems = appLinksEnvProblems(env);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/1 malformed entry, not served/);
  });
});

describe("the files served", () => {
  it("iOS: <Team ID>.<bundle id> on every share page", () => {
    const body = appleAppSiteAssociation({ APPLE_TEAM_ID: TEAM });
    expect(body.applinks.details).toEqual([
      { appID: `${TEAM}.${APP_PACKAGE}`, paths: SHARE_PAGES.map((p) => `${p}/*`) },
    ]);
  });

  it("Android: the package with every listed key", () => {
    expect(assetLinks({ ANDROID_SHA256_FINGERPRINTS: `${KEY_A},${KEY_B}` })).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: { namespace: "android_app", package_name: APP_PACKAGE, sha256_cert_fingerprints: [KEY_A, KEY_B] },
      },
    ]);
  });

  it("unset: valid empty files, never a placeholder (the bug)", () => {
    expect(appleAppSiteAssociation({}).applinks.details).toEqual([]);
    expect(assetLinks({})).toEqual([]);
    expect(JSON.stringify([appleAppSiteAssociation({}), assetLinks({})])).not.toMatch(/REPLACE/i);
  });

  it("the routes, with both vars unset or blank, serve empty files and no placeholder", async () => {
    vi.stubEnv("APPLE_TEAM_ID", "");
    vi.stubEnv("ANDROID_SHA256_FINGERPRINTS", "");
    const aasa = await (await import("@/app/.well-known/apple-app-site-association/route")).GET();
    const links = await (await import("@/app/.well-known/assetlinks.json/route")).GET();
    const served = [await aasa.json(), await links.json()];
    expect(JSON.stringify(served)).not.toMatch(/REPLACE/i);
    expect(served[0].applinks.details).toEqual([]);
    expect(served[1]).toEqual([]);
  });

  it("the routes serve the env as JSON", async () => {
    vi.stubEnv("APPLE_TEAM_ID", TEAM);
    vi.stubEnv("ANDROID_SHA256_FINGERPRINTS", KEY_A);
    const aasa = await (await import("@/app/.well-known/apple-app-site-association/route")).GET();
    const links = await (await import("@/app/.well-known/assetlinks.json/route")).GET();
    expect(aasa.headers.get("content-type")).toMatch(/^application\/json/);
    expect(links.headers.get("content-type")).toMatch(/^application\/json/);
    expect((await aasa.json()).applinks.details[0].appID).toBe(`${TEAM}.${APP_PACKAGE}`);
    const prints: string[] = (await links.json())[0].target.sha256_cert_fingerprints;
    expect(prints).toEqual([KEY_A]);
    for (const p of prints) expect(p).toMatch(SHA256_FINGERPRINT);
  });

  // Skipped (not silently passed) where the app repo isn't next to this one.
  const appJson = `${root}../companiescenterllc/app.json`;
  it.skipIf(!existsSync(appJson))("match the app's own ids (app repo next to this one)", () => {
    const expo = JSON.parse(readFileSync(appJson, "utf8")).expo;
    expect(expo.ios.bundleIdentifier).toBe(APP_PACKAGE);
    expect(expo.ios.associatedDomains).toContain("applinks:companiescenter.com");
    expect(expo.android.package).toBe(APP_PACKAGE);
    const verified = expo.android.intentFilters.filter((f: { autoVerify?: boolean }) => f.autoVerify);
    expect(verified.length).toBeGreaterThan(0);
    for (const f of verified) {
      for (const d of f.data) expect(d.host, JSON.stringify(d)).toBe("companiescenter.com");
    }
  });
});

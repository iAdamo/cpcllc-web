/**
 * Apple App Site Association: iOS Universal Links. iOS fetches it (through
 * Apple's CDN, which caches it up to a day) from
 *   https://companiescenter.com/.well-known/apple-app-site-association
 * It must be served over HTTPS as application/json with no redirect. Built
 * from APPLE_TEAM_ID at `next build`: lib/appLinks.ts.
 */
import { NextResponse } from "next/server";
import { appleAppSiteAssociation, warnIfAppLinksUnset } from "@/lib/appLinks";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  warnIfAppLinksUnset();
  return NextResponse.json(appleAppSiteAssociation(), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

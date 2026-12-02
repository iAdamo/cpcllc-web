/**
 * Android Digital Asset Links: App Links (`autoVerify` in the app's intent
 * filters). Android and Play Console fetch it from
 *   https://companiescenter.com/.well-known/assetlinks.json
 * It must be served over HTTPS as application/json with no redirect. Built
 * from ANDROID_SHA256_FINGERPRINTS at `next build`: lib/appLinks.ts.
 */
import { NextResponse } from "next/server";
import { assetLinks, warnIfAppLinksUnset } from "@/lib/appLinks";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  warnIfAppLinksUnset();
  return NextResponse.json(assetLinks(), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

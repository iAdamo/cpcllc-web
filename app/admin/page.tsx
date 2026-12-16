import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import AdminDashboard from "@/screens/admin";
import { websiteVersions } from "@/lib/legalVersions";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

// Rendered once, when the site is built. The page reads the policy files
// below, and the standalone server image does not ship them, so a page that
// rendered on each request would fail. force-static keeps it a build-time
// page even if a layout later reads cookies or headers.
export const dynamic = "force-static";

export default function AdminPage() {
  // The same files the policy pages render, so Admin > Terms always offers
  // the version the deployed website shows.
  const versions = websiteVersions((file) =>
    fs.readFileSync(path.join(process.cwd(), file), "utf8"),
  );
  return <AdminDashboard websiteVersions={versions} />;
}

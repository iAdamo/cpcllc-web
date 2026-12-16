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

// Read when the site is built, from the same files the policy pages render,
// so Admin > Terms always offers the version the deployed website shows.
const versions = websiteVersions((file) =>
  fs.readFileSync(path.join(process.cwd(), file), "utf8"),
);

export default function AdminPage() {
  return <AdminDashboard websiteVersions={versions} />;
}

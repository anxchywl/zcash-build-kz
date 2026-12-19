import type { Metadata } from "next";
import { headers } from "next/headers";
import { Dashboard } from "@/features/dashboard";
import { operatorAccess } from "@/lib/operator";

export const metadata: Metadata = {
  title: "Dashboard, Zatoll",
  description: "What the API earned in shielded Zcash payments and what the AI cost. Operator only.",
};

export default async function DashboardPage() {
  // checked here so a signed-out visitor gets the sign-in at once, with no skeleton or Sign out first
  const access = operatorAccess(new Request("http://dashboard.local/", { headers: await headers() }));
  return <Dashboard signedIn={access.ok || access.status !== 401} />;
}

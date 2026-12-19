import type { Metadata } from "next";
import { Dashboard } from "@/features/dashboard";

export const metadata: Metadata = {
  title: "Dashboard, Zatoll",
  description: "What the API sold in shielded ZEC and what the AI cost. Operator only.",
};

export default function DashboardPage() {
  return <Dashboard />;
}

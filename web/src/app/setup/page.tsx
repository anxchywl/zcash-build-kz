import type { Metadata } from "next";
import { Setup } from "@/features/site-pages";

export const metadata: Metadata = {
  title: "Run it or pay it, Zatoll",
  description: "Run Zatoll with fixture data, or pay the live testnet site from your own Zcash wallet.",
};

export default function SetupPage() {
  return <Setup />;
}

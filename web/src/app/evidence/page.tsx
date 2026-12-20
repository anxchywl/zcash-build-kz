import type { Metadata } from "next";
import { Evidence } from "@/features/site-pages";

export const metadata: Metadata = {
  title: "Payment evidence, Zatoll",
  description: "Every served payment our team made to test and run Zatoll, with its shielded transaction on a public explorer.",
};

export default function EvidencePage() {
  return <Evidence />;
}

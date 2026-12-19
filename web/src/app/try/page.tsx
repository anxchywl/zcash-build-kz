import type { Metadata } from "next";
import { TryScreen } from "@/features/try";

export const metadata: Metadata = {
  title: "Try a paid call, Zatoll",
  description: "Pay for one summary in shielded ZEC by scanning a QR code. No account and no card.",
};

export default function TryPage() {
  return <TryScreen />;
}

import type { Metadata } from "next";
import { Receipt } from "@/features/receipt";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Call receipt, Zatoll",
  description: "Proof that one API call was paid in shielded ZEC and served.",
  // the call id in the URL is a bearer reference, so receipts stay out of search engines
  robots: { index: false, follow: false },
};

export default async function ReceiptPage({ params }: Props) {
  const { id } = await params;
  return <Receipt id={id} />;
}

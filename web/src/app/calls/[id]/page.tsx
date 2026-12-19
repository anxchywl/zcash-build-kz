import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallSchema, getCall } from "@/features/payments";
import { Receipt } from "@/features/receipt";
import { seedCall } from "@/lib/fixture-seed";

type Props = { params: Promise<{ id: string }> };

const base: Metadata = {
  description: "Proof that one API call was paid with a shielded Zcash payment and served.",
  // the call id in the URL is a bearer reference, so receipts stay out of search engines
  robots: { index: false, follow: false },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const known = await isKnownCall((await params).id);
  return { ...base, title: known ? "Call receipt, Zatoll" : "No call with this id, Zatoll" };
}

export default async function ReceiptPage({ params }: Props) {
  const { id } = await params;
  if (!(await isKnownCall(id))) notFound();
  return <Receipt id={id} />;
}

// reads the store only, so a syncing or unreachable node keeps the receipt's own error state
async function isKnownCall(id: string): Promise<boolean> {
  if (!CallSchema.shape.id.safeParse(id).success) return false;
  return (await getCall(id)) !== null || seedCall(id) !== null;
}

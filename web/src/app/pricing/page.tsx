import type { Metadata } from "next";
import { priceList } from "@/features/paywall";
import { Pricing } from "@/features/site-pages";
import { PAID_ROUTES } from "../api/paid-routes";

// prices and network are settings of the running server, as in the price list itself
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Price list, Zatoll",
  description: "What each paid Zatoll route costs in shielded ZEC, from the same list agents read.",
};

export default function PricingPage() {
  return <Pricing list={priceList(PAID_ROUTES)} />;
}

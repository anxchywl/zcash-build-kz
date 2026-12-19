import type { Metadata } from "next";
import { headers } from "next/headers";
import { Agents } from "@/features/agents";
import { priceList } from "@/features/paywall";
import { PAID_ROUTES } from "../api/paid-routes";

// prices and network are settings of the running server, as in the price list itself
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "For agents, Zatoll",
  description: "How an AI agent pays a Zatoll API per call in shielded ZEC: MCP configuration, prices and limits.",
};

const HOST = /^[a-z0-9.-]+(:\d{1,5})?$/i;

/** The origin the visitor used, so the copied configuration allows this site; a strange host falls back to localhost. */
async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  if (!HOST.test(host)) return "http://localhost:3000";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  const proto = h.get("x-forwarded-proto") === "http" || local ? "http" : "https";
  return `${proto}://${host}`;
}

export default async function AgentsPage() {
  return <Agents origin={await siteOrigin()} list={priceList(PAID_ROUTES)} />;
}

import { explorerHost, type EvidenceEntry } from "@/features/audit";
import { formatZec } from "@/lib/zcash/zatoshi";

// The public site runs on testnet and keeps those receipts. The mainnet sale ran on its own copy
// of the app, so its receipt is not online.
const LIVE_RECEIPTS = "https://z402.anxchywl.dev/calls/";

export type EvidenceRow = {
  kind: string;
  date: string;
  height: number;
  amount: string;
  txid: string;
  explorerUrl: string;
  receiptUrl: string | null;
};

const KINDS = { "call test": "Testnet call", "call main": "Mainnet sale", "topup test": "Overpay top-up", "topup main": "Overpay top-up" };

/** For example "19 Dec 2026, 15:48 UTC". */
export function formatUtc(seconds: number): string {
  const d = new Date(seconds * 1000);
  const month = d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  const time = d.toISOString().slice(11, 16);
  return `${d.getUTCDate()} ${month} ${d.getUTCFullYear()}, ${time} UTC`;
}

export function evidenceRows(entries: EvidenceEntry[]): EvidenceRow[] {
  return [...entries].sort((a, b) => a.at - b.at).map((e) => ({
    kind: KINDS[`${e.kind} ${e.network}`],
    date: formatUtc(e.at),
    height: e.height,
    amount: `${formatZec(e.amountZat)} ${e.network === "test" ? "TAZ" : "ZEC"}`,
    txid: e.txid,
    explorerUrl: `https://${explorerHost(e.network)}/v1/transactions/${e.txid}`,
    receiptUrl: e.kind === "call" && e.network === "test" && e.callId ? `${LIVE_RECEIPTS}${e.callId}` : null,
  }));
}

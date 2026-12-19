import type { Call, Topup } from "@/features/payments";
import type { Stats } from "@/features/paywall";

export type StatsMeta = Pick<Stats, "network" | "source" | "overpaySource">;

// Overpay cents can be fractional; rounding keeps float sums like 0.1 + 0.2 readable.
const roundCents = (cents: number) => Math.round(cents * 1e6) / 1e6;

/** Counts only served calls and top-ups of the current network, so testnet TAZ and mainnet ZEC
 *  never add up. */
export function computeStats(calls: Call[], topups: Topup[], balanceCents: number | null, meta: StatsMeta): Stats {
  const served = calls.filter((c) => c.network === meta.network && c.servedAt !== null);
  return {
    ...meta,
    callsServed: served.length,
    earnedZat: served.reduce((sum, c) => sum + c.payment.paidZat, 0),
    aiCostCents: roundCents(served.reduce((sum, c) => sum + (c.result?.costCents ?? 0), 0)),
    overpayBalanceCents: balanceCents,
    lastTopup: topups.filter((t) => t.network === meta.network).sort((a, b) => b.at - a.at)[0] ?? null,
  };
}

import type { Call } from "@/features/payments";

const MICRO = 1_000_000;
const ZAT_PER_ZEC = 100_000_000;
/** A dated reference for the margin, not a live feed: CoinGecko on 19 Dec 2026. */
export const REFERENCE_RATE = { centsPerZec: 66_600, label: "666 USD per ZEC, CoinGecko on 19 Dec 2026" };

export type BreakEven =
  | { kind: "none" }
  | {
      kind: "known";
      orders: number;
      /** median Overpay charge of one order, in millionths of a cent */
      costMicroCents: number;
      /** the ZEC price in cents at which one call pays for its model, rounded up */
      breakEvenCentsPerZec: number;
      /** what one call earns at REFERENCE_RATE minus its model cost, in millionths of a cent */
      marginMicroCents: number;
    };

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Overpay costs can be fractional cents, so they are counted in integer millionths of a cent. */
export function breakEven(calls: Call[], route: string, network: Call["network"], priceZat: number): BreakEven {
  const costs = calls
    .filter((c) => c.route === route && c.network === network && c.servedAt !== null && c.result != null)
    .map((c) => Math.round((c.result?.costCents ?? 0) * MICRO))
    .sort((a, b) => a - b);
  if (costs.length === 0 || priceZat <= 0) return { kind: "none" };
  const cost = median(costs);
  // cents per ZEC = cost in cents * zat per ZEC / price in zat
  const breakEvenCentsPerZec = Math.ceil((cost * ZAT_PER_ZEC) / MICRO / priceZat);
  const earnedMicroCents = Math.round((priceZat * REFERENCE_RATE.centsPerZec * MICRO) / ZAT_PER_ZEC);
  return { kind: "known", orders: costs.length, costMicroCents: cost, breakEvenCentsPerZec, marginMicroCents: earnedMicroCents - cost };
}

/** For display only: millionths of a cent as cents, at most 2 decimals; a cost under that is not shown as 0. */
export function formatCents(microCents: number): string {
  if (microCents > 0 && microCents < MICRO / 100) return "under 0.01 cents";
  return `${Number((microCents / MICRO).toFixed(2))} cents`;
}

/** For display only: cents as USD with 2 decimals. */
export function formatUsd(cents: number): string {
  return `${(cents / 100).toFixed(2)} USD`;
}

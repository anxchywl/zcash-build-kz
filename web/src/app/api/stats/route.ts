import { NextResponse } from "next/server";
import { getOverpayClient } from "@/features/overpay";
import { listCalls, listTopups } from "@/features/payments";
import { ApiErrorSchema, StatsSchema } from "@/features/paywall";
import { computeStats } from "@/features/stats";
import { env } from "@/lib/env";
import { withSeed, withSeedTopups } from "@/lib/fixture-seed";
import { operatorAccess } from "@/lib/operator";
import { ChainUnavailableError } from "@/lib/zcash";

// listCalls caps at its maximum, so stats cover the newest 200 calls.
const STATS_CALLS = 200;
const fail = (status: number, error: string, hint?: string) =>
  NextResponse.json(ApiErrorSchema.parse({ error, hint }), { status });

async function overpayBalance(): Promise<number | null> {
  try {
    return (await getOverpayClient().balance()).balanceCents;
  } catch {
    return null;
  }
}

/** Operator only. Overpay being down leaves the balance null and still answers 200. */
export async function GET(req: Request) {
  const access = operatorAccess(req);
  if (!access.ok) return fail(access.status, access.error, access.hint);
  const e = env();
  try {
    const [calls, topups, balance] = await Promise.all([listCalls({ limit: STATS_CALLS }), listTopups(), overpayBalance()]);
    const stats = computeStats(withSeed(calls), withSeedTopups(topups), balance, {
      network: e.ZCASH_NETWORK,
      source: e.CHAIN_SOURCE,
      overpaySource: e.OVERPAY_SOURCE,
    });
    return NextResponse.json(StatsSchema.parse(stats));
  } catch (err) {
    if (err instanceof ChainUnavailableError) return fail(503, err.message, "Check that zecd is running, then reload");
    throw err;
  }
}

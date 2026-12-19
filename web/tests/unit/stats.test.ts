import { describe, expect, it } from "vitest";
import type { Call, Topup } from "@/features/payments";
import { StatsSchema } from "@/features/paywall";
import { computeStats } from "@/features/stats";

const meta = { network: "test", source: "fixture", overpaySource: "fixture" } as const;

function call(over: Partial<Call> & { costCents?: number }): Call {
  const { costCents = 0.1, ...rest } = over;
  return {
    id: "aaaaaaaaaaaa",
    route: "/api/summarize",
    network: "test",
    address: "utest1example",
    amountZat: 100_000,
    memo: "z402:aaaaaaaaaaaa",
    requestHash: "0".repeat(64),
    minConfirmations: 0,
    createdAt: 1_766_149_000,
    expiresAt: 1_766_149_900,
    payment: { status: "seen", paidZat: 100_000, txids: [], seenAt: 1_766_149_004, confirmedAt: null, height: null, late: false },
    servedAt: 1_766_149_006,
    result: { model: "openai/gpt-5-mini", costCents, output: "" },
    ...rest,
  };
}

const topup = (at: number): Topup => ({ txid: "d".repeat(64), network: "main", amountZat: 250_000, amountCents: 100, at });

describe("computeStats", () => {
  it("counts served calls of the current network only", () => {
    const calls = [
      call({ costCents: 0.1 }),
      call({ costCents: 0.2, payment: { ...call({}).payment, paidZat: 120_000 } }),
      call({ servedAt: null, result: null }),
      call({ network: "main", amountZat: 5_000_000 }),
    ];
    const stats = computeStats(calls, [], 4992, meta);
    expect(stats).toMatchObject({ callsServed: 2, earnedZat: 220_000, aiCostCents: 0.3, overpayBalanceCents: 4992 });
    expect(StatsSchema.parse(stats)).toEqual(stats);
  });

  it("keeps a null balance when Overpay is unreachable", () => {
    const stats = computeStats([call({})], [], null, meta);
    expect(stats.overpayBalanceCents).toBeNull();
    expect(StatsSchema.safeParse(stats).success).toBe(true);
  });

  it("picks the newest top-up of the current network, or null without one", () => {
    const testnet = (at: number): Topup => ({ ...topup(at), network: "test" });
    expect(computeStats([], [testnet(1), testnet(3), topup(4), testnet(2)], 0, meta).lastTopup?.at).toBe(3);
    expect(computeStats([], [topup(4)], 0, meta).lastTopup).toBeNull();
    expect(computeStats([], [], 0, meta)).toMatchObject({ callsServed: 0, earnedZat: 0, aiCostCents: 0, lastTopup: null });
  });
});

import { describe, expect, it } from "vitest";
import type { Call } from "@/features/payments";
import { breakEven, formatCents, formatUsd } from "@/features/site-pages/break-even";

function call(costCents: number, over: Partial<Call> = {}): Call {
  return {
    id: "aaaaaaaaaaaa",
    route: "summarize",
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
    result: { model: "openai/gpt-5-mini", costCents, output: "a summary" },
    ...over,
  };
}

describe("breakEven", () => {
  it("takes the median order cost and the ZEC price where a call pays for it", () => {
    const result = breakEven([call(0.3), call(0.08), call(0.1)], "summarize", "test", 100_000);
    // median 0.1 cents for 0.001 ZEC: 100 cents per ZEC; at 666 USD a call earns 66.6 cents
    expect(result).toEqual({ kind: "known", orders: 3, costMicroCents: 100_000, breakEvenCentsPerZec: 100, marginMicroCents: 66_500_000 });
  });

  it("averages the two middle costs of an even count, and rounds the break-even up", () => {
    const result = breakEven([call(0.1), call(0.2)], "summarize", "test", 300_000);
    expect(result).toMatchObject({ costMicroCents: 150_000, breakEvenCentsPerZec: 50 });
  });

  it("counts only served calls of this route and network", () => {
    const calls = [
      call(9, { servedAt: null, result: null }),
      call(9, { route: "translate" }),
      call(9, { network: "main" }),
      call(0.08),
    ];
    expect(breakEven(calls, "summarize", "test", 100_000)).toMatchObject({ orders: 1, costMicroCents: 80_000 });
  });

  it("says none when no served call has a cost", () => {
    expect(breakEven([], "summarize", "test", 100_000)).toEqual({ kind: "none" });
  });
});

describe("display helpers", () => {
  it("shows cents and USD without float noise", () => {
    expect(formatCents(80_000)).toBe("0.08 cents");
    expect(formatCents(66_500_000)).toBe("66.5 cents");
    expect(formatCents(66_533_600)).toBe("66.53 cents");
    expect(formatCents(1_200)).toBe("under 0.01 cents");
    expect(formatCents(0)).toBe("0 cents");
    expect(formatUsd(100)).toBe("1.00 USD");
  });
});

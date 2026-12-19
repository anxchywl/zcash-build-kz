import { describe, expect, it } from "vitest";
import { priceRows } from "@/features/agents/price-rows";
import { priceList, SummarizeRequestSchema, withPaywall } from "@/features/paywall";

const route = (path: string, priceZat: number, minConfirmations: number) =>
  withPaywall(async () => ({ output: "x", model: "m", costCents: 0 }), {
    route: path, priceZat, schema: SummarizeRequestSchema, description: `One ${path}`, minConfirmations,
  });

describe("priceRows", () => {
  const list = priceList([route("summarize", 100_000, 0), route("translate", 250_000, 2)]);

  it("shows each offer of the price list with its price in zat and in the network's coin", () => {
    expect(priceRows(list)).toEqual([
      { method: "POST", path: "/api/summarize", description: "One summarize", priceZat: 100_000, price: "0.001 TAZ", minConfirmations: 0 },
      { method: "POST", path: "/api/translate", description: "One translate", priceZat: 250_000, price: "0.0025 TAZ", minConfirmations: 2 },
    ]);
  });

  it("names ZEC on mainnet", () => {
    expect(priceRows({ ...list, network: "zcash-mainnet" }).map((row) => row.price)).toEqual(["0.001 ZEC", "0.0025 ZEC"]);
  });
});

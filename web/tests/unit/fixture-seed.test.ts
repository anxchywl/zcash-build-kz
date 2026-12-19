import { beforeEach, describe, expect, it, vi } from "vitest";
import operatorFixture from "../../fixtures/api/calls.json";
import publicFixture from "../../fixtures/api/calls-public.json";
import seed from "../../fixtures/api/calls-seed.json";

const source = { value: "fixture" as "fixture" | "zecd" };
vi.mock("@/lib/env", () => ({ env: () => ({ CHAIN_SOURCE: source.value, PURGE_AFTER_HOURS: 24 }) }));

const { CallSchema, toOperator, toPublic } = await import("@/features/payments");
const { fixtureSeed, seedCall, withSeed, withSeedTopups } = await import("@/lib/fixture-seed");

beforeEach(() => {
  source.value = "fixture";
});

describe("calls-seed.json", () => {
  const calls = seed.calls.map((c) => CallSchema.parse(c));

  it("holds five full calls, one per status", () => {
    expect(calls.map((c) => c.id)).toEqual(["fx0000000001", "fx0000000002", "fx0000000003", "fx0000000004", "fx0000000005"]);
    expect(new Set(calls.map((c) => c.payment.status))).toEqual(new Set(["requested", "seen", "confirmed", "underpaid", "expired"]));
  });

  it("holds one testnet top-up in fixture mode", () => {
    expect(withSeedTopups([]).map((t) => t.network)).toEqual(["test"]);
  });

  it("matches the operator and public fixtures", () => {
    expect(calls.map(toOperator)).toEqual(operatorFixture.calls);
    expect(calls.map(toPublic)).toEqual(publicFixture.calls);
  });
});

describe("withSeed", () => {
  it("adds the seed in fixture mode and lets the store win on an id clash", () => {
    const stored = { ...fixtureSeed()[0], amountZat: 7 };
    const merged = withSeed([stored]);
    expect(merged).toHaveLength(5);
    expect(merged[0]).toBe(stored);
    expect(seedCall("fx0000000003")?.payment.status).toBe("underpaid");
  });

  it("never seeds when the chain is zecd", () => {
    source.value = "zecd";
    expect(withSeed([])).toEqual([]);
    expect(withSeedTopups([])).toEqual([]);
    expect(seedCall("fx0000000001")).toBeNull();
  });
});

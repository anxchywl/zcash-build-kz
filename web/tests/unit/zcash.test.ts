import { describe, expect, it } from "vitest";
import {
  AmountError,
  MemoError,
  PaymentRequestError,
  buildPaymentUri,
  checkAddress,
  formatZec,
  memoByteLength,
  memoFromBase64Url,
  memoFromHex,
  memoToBase64Url,
  parsePaymentUri,
  parseZec,
} from "@/lib/zcash";
import { fixtureClient } from "@/lib/zcash/fixture-client";
import recorded from "../../fixtures/chain/default.json";

const UA = "utest1fixtureaddressaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

describe("zatoshi", () => {
  it("parses ZEC strings to integer zatoshi", () => {
    expect(parseZec("0.0001")).toBe(10_000);
    expect(parseZec("1")).toBe(100_000_000);
    expect(parseZec("0.00000001")).toBe(1);
    expect(parseZec("21000000")).toBe(2_100_000_000_000_000);
  });
  it("rejects bad amounts", () => {
    for (const bad of ["", "-1", "1e-4", "0.000000001", "1,5", "abc", "21000000.00000001"]) {
      expect(() => parseZec(bad)).toThrow(AmountError);
    }
  });
  it("formats without trailing zeros", () => {
    expect(formatZec(10_000)).toBe("0.0001");
    expect(formatZec(100_000_000)).toBe("1");
    expect(formatZec(0)).toBe("0");
    expect(() => formatZec(0.5)).toThrow(AmountError);
  });
});

describe("memo", () => {
  it("counts bytes, not characters", () => {
    expect(memoByteLength("абв")).toBe(6);
    expect(() => memoToBase64Url("а".repeat(257))).toThrow(MemoError);
    expect(() => memoToBase64Url("x".repeat(512))).not.toThrow();
    expect(() => memoToBase64Url("x".repeat(513))).toThrow(MemoError);
  });
  it("round-trips base64url without padding", () => {
    const encoded = memoToBase64Url("S3 ZNS spike");
    expect(encoded).toBe("UzMgWk5TIHNwaWtl");
    expect(memoFromBase64Url(memoToBase64Url("Сәлем, v1:ab?/+"))).toBe("Сәлем, v1:ab?/+");
    expect(memoToBase64Url("??>")).not.toMatch(/[+/=]/);
  });
  it("decodes hex memos and flags binary ones", () => {
    expect(memoFromHex(Buffer.from("hi").toString("hex") + "00".repeat(510))).toBe("hi");
    expect(memoFromHex("f6" + "00".repeat(511))).toBe("");
    expect(memoFromHex("ff00")).toBeNull();
    expect(() => memoFromHex("zz")).toThrow(MemoError);
  });
});

describe("address", () => {
  it("accepts only unified addresses on the configured network", () => {
    expect(checkAddress(UA, "test")).toEqual({ ok: true });
    expect(checkAddress(UA, "main")).toEqual({ ok: false, reason: "wrong-network" });
    expect(checkAddress("ztestsapling1" + "a".repeat(60), "test")).toEqual({ ok: false, reason: "not-unified" });
    expect(checkAddress("tmXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX".toLowerCase(), "test")).toEqual({ ok: false, reason: "not-unified" });
    expect(checkAddress("utest1 short", "test")).toEqual({ ok: false, reason: "malformed" });
  });
});

describe("zip321", () => {
  it("builds and parses a single payment", () => {
    const uri = buildPaymentUri({ address: UA, amountZat: 10_000, memo: "v1:abc", message: "Пример оплаты" }, "test");
    expect(uri.startsWith(`zcash:${UA}?amount=0.0001&memo=`)).toBe(true);
    expect(parsePaymentUri(uri, "test")).toEqual({ address: UA, amountZat: 10_000, memo: "v1:abc", message: "Пример оплаты" });
  });
  it("rejects what we cannot honour", () => {
    expect(() => buildPaymentUri({ address: UA, amountZat: 0 }, "test")).toThrow(PaymentRequestError);
    expect(() => buildPaymentUri({ address: UA, amountZat: 1 }, "main")).toThrow(PaymentRequestError);
    expect(() => parsePaymentUri(`zcash:${UA}?amount=1&amount=2`, "test")).toThrow(PaymentRequestError);
    expect(() => parsePaymentUri(`zcash:${UA}?amount.1=1`, "test")).toThrow(PaymentRequestError);
    expect(() => parsePaymentUri(`zcash:${UA}?req-future=1`, "test")).toThrow(PaymentRequestError);
  });
});

describe("fixture client", () => {
  it("labels itself and filters incoming payments", async () => {
    const chain = fixtureClient("test");
    expect(chain.source).toBe("fixture");
    expect((await chain.status()).source).toBe("fixture");
    const all = await chain.listIncoming();
    expect(all.length).toBeGreaterThan(0);
    expect(await chain.listIncoming({ address: all[0].address })).toEqual([all[0]]);
    expect(await chain.getIncoming("0".repeat(64))).toBeNull();
    expect(await chain.newAddress()).not.toBe(await chain.newAddress());
  });
  it("serves a testnet recording: two paid calls, one underpaid, and new addresses nobody paid", async () => {
    expect(recorded.recordedFrom).toBe("testnet");
    const chain = fixtureClient("test");
    expect((await chain.listIncoming()).map(({ amountZat, height }) => ({ amountZat, height }))).toEqual([
      { amountZat: 100_000, height: 4762754 },
      { amountZat: 100_000, height: 4762781 },
      { amountZat: 40_000, height: null },
    ]);
    for (let i = 0; i < recorded.addresses.length; i++) {
      const address = await chain.newAddress();
      expect(checkAddress(address, "test")).toMatchObject({ ok: true });
      expect(await chain.listIncoming({ address })).toEqual([]);
    }
  });
  it("rejects malformed fixture files", () => {
    expect(() => fixtureClient("test", { recordedFrom: "synthetic" })).toThrow();
  });
});

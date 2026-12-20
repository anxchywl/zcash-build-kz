import { describe, expect, it } from "vitest";
import ua from "../../fixtures/vectors/unified-address.json";
import zip321 from "../../fixtures/vectors/zip-321.json";
import { addressKind, addressNetwork, checkAddress } from "@/lib/zcash/address";
import { AmountError, parseZec } from "@/lib/zcash/zatoshi";
import { buildPaymentUri, parsePaymentUri, PaymentRequestError } from "@/lib/zcash/zip321";

// Official vectors: ZIP-321 text and zcash-test-vectors. Sources and commits in fixtures/vectors/README.md.

describe("ZIP-321 amounts from the ZIP text", () => {
  it.each(Object.entries(zip321.amounts.valid))("reads %s as %i zatoshi", (amount, zat) => {
    expect(parseZec(amount)).toBe(zat);
  });

  it.each(zip321.amounts.invalid)("refuses %s", (amount) => {
    expect(() => parseZec(amount)).toThrow(AmountError);
  });
});

describe("ZIP-321 example URIs", () => {
  const invalid = zip321.uris.filter((v) => v.zip === "invalid");
  const valid = zip321.uris.filter((v) => v.zip === "valid");

  it.each(invalid.map((v) => [v.what, v.uri]))("refuses the invalid example: %s", (_what, uri) => {
    expect(() => parsePaymentUri(uri, "test")).toThrow(PaymentRequestError);
  });

  // We take only one payment to a unified address in the URI path. The ZIP's valid examples
  // pay Sapling, transparent or several recipients, so our policy refuses them on purpose.
  it("refuses the Sapling example as not unified", () => {
    expect(() => parsePaymentUri(valid[0].uri, "test")).toThrow("address rejected: not-unified");
  });

  it.each(valid.slice(1).map((v) => [v.what, v.uri]))("refuses the multi-payment example: %s", (_what, uri) => {
    expect(() => parsePaymentUri(uri, "test")).toThrow(PaymentRequestError);
  });
});

describe("unified address vectors", () => {
  it("vendors all 60 vectors", () => {
    expect(ua.vectors).toHaveLength(60);
  });

  it.each(ua.vectors.map((v, i) => [i, v.unified_addr]))("vector %i is a mainnet unified address", (_i, address) => {
    expect(addressNetwork(address)).toBe("main");
    expect(addressKind(address, "main")).toBe("unified");
    expect(checkAddress(address, "main")).toEqual({ ok: true });
    expect(checkAddress(address, "test")).toEqual({ ok: false, reason: "wrong-network" });
  });

  it.each(ua.vectors.map((v, i) => [i, v.unified_addr]))("vector %i survives a payment URI round trip", (_i, address) => {
    const req = { address, amountZat: 12_345, memo: "z402:abcdefghijkl" };
    const uri = buildPaymentUri(req, "main");
    expect(parsePaymentUri(uri, "main")).toEqual(req);
    expect(() => buildPaymentUri(req, "test")).toThrow("address rejected: wrong-network");
  });
});

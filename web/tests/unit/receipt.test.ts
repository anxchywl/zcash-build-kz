import { describe, expect, it } from "vitest";
import { describeConfirmed, nextStep } from "@/features/receipt/describe";
import { CallPublicSchema } from "@/features/payments";
import fixtures from "../../fixtures/api/calls-public.json";

const base = CallPublicSchema.parse(fixtures.calls[0]);
const row = (payment: Partial<typeof base.payment>, servedAt: number | null = 10) =>
  describeConfirmed({ ...base, servedAt, payment: { ...base.payment, seenAt: null, confirmedAt: null, ...payment } });

describe("next step of a receipt", () => {
  const step = (over: Partial<typeof base>, payment: Partial<typeof base.payment> = {}) =>
    nextStep({ ...base, servedAt: null, route: "summarize", ...over, payment: { ...base.payment, status: "requested", paidZat: 0, ...payment } });

  it("leads an unserved call on, and never asks a payer to start again", () => {
    expect(step({})?.href).toBe(`/try?call=${base.id}`);
    expect(step({}, { status: "underpaid", paidZat: 5 })?.href).toBe(`/try?call=${base.id}`);
    expect(step({}, { status: "expired" })?.href).toBe("/try");
    expect(step({})?.label).toBe("Open the payment page");
    expect(step({}, { status: "seen", paidZat: 5 })?.label).toBe("Get the result");
    expect(step({ route: "translate" })?.href).toBe("/try");
    expect(step({ route: "translate" }, { status: "seen", paidZat: 5 })).toBeNull();
    expect(step({ servedAt: 10 })).toBeNull();
  });
});

describe("confirmed row of the receipt", () => {
  it("is true for every status", () => {
    expect(row({ status: "confirmed", seenAt: 10, confirmedAt: 60 })).toBe("Yes");
    expect(row({ status: "seen", seenAt: 10 })).toBe("Not yet. Reload to check again.");
    expect(row({ status: "underpaid", seenAt: 10 })).toBe("Not paid in full");
    expect(row({ status: "expired" }, null)).toBe("No");
    expect(row({ status: "requested" }, null)).toBe("Not yet");
  });

  it("does not deny an earlier payment that a reorg dropped", () => {
    expect(row({ status: "requested" })).toBe("No payment on chain now");
    expect(row({ status: "expired" })).toBe("No payment on chain now");
  });
});

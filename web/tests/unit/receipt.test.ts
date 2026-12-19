import { describe, expect, it } from "vitest";
import { describeConfirmed } from "@/features/receipt/describe";
import { CallPublicSchema } from "@/features/payments";
import fixtures from "../../fixtures/api/calls-public.json";

const base = CallPublicSchema.parse(fixtures.calls[0]);
const row = (payment: Partial<typeof base.payment>) =>
  describeConfirmed({ ...base, payment: { ...base.payment, seenAt: null, confirmedAt: null, ...payment } });

describe("confirmed row of the receipt", () => {
  it("is true for every status", () => {
    expect(row({ status: "confirmed", seenAt: 10, confirmedAt: 60 })).toBe("Yes");
    expect(row({ status: "seen", seenAt: 10 })).toBe("Not yet. Reload to check again.");
    expect(row({ status: "underpaid", seenAt: 10 })).toBe("Not paid in full");
    expect(row({ status: "expired" })).toBe("No payment on chain now");
  });

  it("does not deny an earlier payment that a reorg dropped", () => {
    expect(row({ status: "requested" })).toBe("No payment on chain now");
  });
});

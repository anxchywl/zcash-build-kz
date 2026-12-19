import { describe, expect, it } from "vitest";
import challenge from "../../fixtures/api/challenge.json";
import paid from "../../fixtures/api/paid.json";
import calls from "../../fixtures/api/calls.json";
import stats from "../../fixtures/api/stats.json";
import { CallsListSchema, PaidResponseSchema, PaymentChallengeSchema, StatsSchema } from "@/features/paywall";
import { memoFromBase64Url } from "@/lib/zcash";

describe("frozen API fixtures match the schemas", () => {
  it("parse", () => {
    expect(PaymentChallengeSchema.parse(challenge).status).toBe("requested");
    expect(PaidResponseSchema.parse(paid).call.payment.status).toBe("confirmed");
    expect(CallsListSchema.parse(calls).calls).toHaveLength(5);
    expect(StatsSchema.parse(stats).overpaySource).toBe("fixture");
  });
  it("the challenge URI carries the memo", () => {
    const c = PaymentChallengeSchema.parse(challenge);
    expect(memoFromBase64Url(new URL(c.uri.replace("zcash:", "zcash://x/")).searchParams.get("memo")!)).toBe(c.memo);
  });
});

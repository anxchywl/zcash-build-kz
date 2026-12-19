import { describe, expect, it } from "vitest";
import challenge from "../../fixtures/api/challenge.json";
import paid from "../../fixtures/api/paid.json";
import calls from "../../fixtures/api/calls.json";
import callsPublic from "../../fixtures/api/calls-public.json";
import stats from "../../fixtures/api/stats.json";
import { CallPublicSchema } from "@/features/payments";
import { CallsListSchema, PaidResponseSchema, PaymentChallengeSchema, StatsSchema } from "@/features/paywall";
import { memoFromBase64Url } from "@/lib/zcash";

describe("frozen API fixtures match the schemas", () => {
  it("parse", () => {
    expect(PaymentChallengeSchema.parse(challenge).accepts[0].extra.status).toBe("requested");
    expect(PaidResponseSchema.parse(paid).call.payment.status).toBe("confirmed");
    expect(CallsListSchema.parse(calls).calls).toHaveLength(5);
    expect(callsPublic.calls.map((c) => CallPublicSchema.parse(c).id)).toHaveLength(5);
    expect(StatsSchema.parse(stats).overpaySource).toBe("fixture");
  });
  it("the public view carries no address, memo or txids", () => {
    const text = JSON.stringify(callsPublic) + JSON.stringify(paid);
    expect(text).not.toMatch(/utest1|"memo"|"txids"/);
  });
  it("the challenge URI carries the memo", () => {
    const { extra } = PaymentChallengeSchema.parse(challenge).accepts[0];
    expect(memoFromBase64Url(new URL(extra.uri.replace("zcash:", "zcash://x/")).searchParams.get("memo")!)).toBe(extra.memo);
  });
});

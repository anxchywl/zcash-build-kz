import { expect, test } from "@playwright/test";
import { PAYMENT_HEADER, PaymentChallengeSchema } from "../../src/features/paywall/schema";

const url = "/api/summarize";

test("no payment header gets 402 with a valid x402 challenge", async ({ request }) => {
  const res = await request.post(url, { data: { text: "hi" } });
  expect(res.status()).toBe(402);
  const challenge = PaymentChallengeSchema.parse(await res.json());
  const [accept] = challenge.accepts;
  expect(accept.scheme).toBe("zcash-shielded");
  expect(accept.network).toBe("zcash-testnet");
  expect(accept.resource).toBe(url);
  expect(accept.description).toBe("One summary");
  expect(accept.maxAmountRequired).toBe("100000");
  expect(accept.extra.memo).toBe(`z402:${accept.extra.callId}`);
  expect(accept.extra.uri).toMatch(/^zcash:/);
  expect(accept.extra.status).toBe("requested");
  expect(accept.extra.statusUrl).toBe(`/api/calls/${accept.extra.callId}`);
});

test("bad input is refused before any call is created", async ({ request }) => {
  expect((await request.post(url, { data: { text: "   " } })).status()).toBe(400);
  expect((await request.post(url, { data: { text: "a".repeat(8001) } })).status()).toBe(413);
  expect((await request.post(url, { data: "not json", headers: { "content-type": "application/json" } })).status()).toBe(400);
  expect((await request.post(url, { data: { text: "hi" }, headers: { [PAYMENT_HEADER]: "%%%" } })).status()).toBe(400);
});

test("a call id nobody issued is 404", async ({ request }) => {
  const header = Buffer.from(
    JSON.stringify({ x402Version: 1, scheme: "zcash-shielded", network: "zcash-testnet", payload: { callId: "zzzzzzzzzzzz" } }),
  ).toString("base64url");
  const res = await request.post(url, { data: { text: "hi" }, headers: { [PAYMENT_HEADER]: header } });
  expect(res.status()).toBe(404);
});

import { expect, test } from "@playwright/test";
import { PAYMENT_HEADER, PaymentChallengeSchema } from "../../src/features/paywall/schema";

const url = "/api/translate";
const body = { text: "Payments can be private.", to: "kk" };

test("translate is a paid route of its own, and its call id opens nothing else", async ({ request }) => {
  const res = await request.post(url, { data: body });
  expect(res.status()).toBe(402);
  const [accept] = PaymentChallengeSchema.parse(await res.json()).accepts;
  expect(accept.resource).toBe(url);
  expect(accept.description).toBe("One translation");

  const payment = { x402Version: 1, scheme: accept.scheme, network: accept.network, payload: { callId: accept.extra.callId } };
  const headers = { [PAYMENT_HEADER]: Buffer.from(JSON.stringify(payment)).toString("base64url") };
  expect((await request.post("/api/summarize", { data: { text: body.text }, headers })).status()).toBe(404);
  expect((await request.post(url, { data: { ...body, to: "ru" }, headers })).status()).toBe(409);
  // fixture payments appear after 4 seconds
  await expect.poll(async () => (await request.post(url, { data: body, headers })).status(), { timeout: 15_000 }).toBe(200);
});

test("translate refuses a language it does not know", async ({ request }) => {
  expect((await request.post(url, { data: { ...body, to: "xx" } })).status()).toBe(400);
});

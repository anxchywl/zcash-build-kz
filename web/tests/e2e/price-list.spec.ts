import { expect, test } from "@playwright/test";
import { PAYMENT_HEADER, PaymentChallengeSchema, RECEIPT_HEADER } from "../../src/features/paywall/schema";

// its own address, so it does not use up the 10 challenges a minute of the other specs
test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.15.0.1" } });

test("the price list matches what each route asks, and a paid answer names its receipt", async ({ request }) => {
  const res = await request.get("/.well-known/zatoll.json");
  expect(res.status()).toBe(200);
  const list = await res.json();
  expect(list.network).toBe("zcash-testnet");
  expect(list.paid.map((p: { path: string }) => p.path)).toEqual(["/api/summarize", "/api/translate"]);

  const data = { text: "hi" };
  for (const { path, priceZat, description } of list.paid) {
    const challenge = await request.post(path, { data });
    expect(challenge.status()).toBe(402);
    expect(challenge.headers()[RECEIPT_HEADER]).toBeUndefined();
    const [accept] = PaymentChallengeSchema.parse(await challenge.json()).accepts;
    expect(accept).toMatchObject({ resource: path, description, maxAmountRequired: String(priceZat) });

    const { callId } = accept.extra;
    const payment = { x402Version: 1, scheme: accept.scheme, network: accept.network, payload: { callId } };
    const headers = { [PAYMENT_HEADER]: Buffer.from(JSON.stringify(payment)).toString("base64url") };
    // fixture payments appear after 4 seconds
    await expect.poll(async () => (await request.post(path, { data, headers })).headers()[RECEIPT_HEADER], { timeout: 12_000 }).toBe(`/calls/${callId}`);
  }
});

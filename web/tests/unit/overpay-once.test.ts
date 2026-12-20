import { describe, expect, it } from "vitest";
import { createLiveClient, OverpayOutputError, OverpayTimeoutError } from "@/features/overpay";

const config = { apiUrl: "https://overpay.test/api/v1", apiKey: "test-key", model: "openai/gpt-5-mini" };
const input = { model: config.model, prompt: "Summarise this.", callId: "testcall0001" };
const KEY = "idempotency-key";

type Ends = "delivered" | "rejected" | "runs" | "unpaid" | "invalid";
/** Overpay as its docs describe it: the first answer to a key is stored and repeated, while the order itself moves on. */
function overpay() {
  const state = { ends: "delivered" as Ends, loseAnswer: false };
  const orders: Ends[] = [];
  const keys: (string | null)[] = [];
  const answers = new Map<string, { status: number; body: string }>();
  const data = (id: number, ends: Ends | "new") => ({
    id: `ord-${id}`,
    fulfillment_status: ends === "delivered" || ends === "rejected" ? ends : "processing",
    fulfillment_error: null,
    settled_amount_cents: 0.1,
    rejection: ends === "rejected" ? { reason_code: "upstream_unavailable" } : null,
    delivered_content: ends === "delivered" ? JSON.stringify({ description: `answer ${id}` }) : null,
  });
  const fakeFetch = (async (url: string, init?: RequestInit) => {
    if (init?.method !== "POST") {
      const id = Number(url.split("-").pop());
      return Response.json({ data: data(id, orders[id - 1]) });
    }
    const key = new Headers(init.headers).get(KEY);
    keys.push(key);
    const known = key === null ? undefined : answers.get(key);
    if (known) return new Response(known.body, { status: known.status, headers: { "Idempotent-Replayed": "true" } });
    const invalid = state.ends === "invalid";
    const payment = state.ends === "unpaid" ? { status: "failed", code: "redemption_failed" } : { status: "fully_paid" };
    const body = JSON.stringify(invalid ? { error: "no", code: "unknown_variant" } : { data: data(orders.push(state.ends), "new"), payment });
    const status = invalid ? 422 : 201;
    if (key) answers.set(key, { status, body });
    if (state.loseAnswer) throw new Error("connection reset");
    return new Response(body, { status });
  }) as typeof fetch;
  const client = () => createLiveClient({ config, fetch: fakeFetch, pollMs: 1, timeoutMs: 80 });
  return { state, orders, keys, client };
}

describe("one Overpay order per paid call", () => {
  it("a retry after a served answer gets the same order, also after a restart", async () => {
    const o = overpay();
    const first = await o.client().infer(input);
    expect(await o.client().infer(input)).toEqual(first);
    expect(o.orders).toHaveLength(1);
  });

  it("a retry after a timeout picks up the order that was still running", async () => {
    const o = overpay();
    o.state.ends = "runs";
    const client = o.client();
    await expect(client.infer(input)).rejects.toBeInstanceOf(OverpayTimeoutError);
    o.orders[0] = "delivered";
    expect((await client.infer(input)).orderId).toBe("ord-1");
    expect(o.orders).toHaveLength(1);
  });

  it("a retry after a lost answer finds the order that was placed", async () => {
    const o = overpay();
    o.state.loseAnswer = true;
    const client = o.client();
    await expect(client.infer(input)).rejects.toThrow("could not be reached");
    o.state.loseAnswer = false;
    expect((await client.infer(input)).orderId).toBe("ord-1");
    expect(o.orders).toHaveLength(1);
  });

  it.each<[string, boolean]>([["in the same process", false], ["after a restart", true]])(
    "a rejected order is not repeated for ever, %s",
    async (_name, restart) => {
      const o = overpay();
      o.state.ends = "rejected";
      let client = o.client();
      for (const orders of [1, 2, 3]) {
        await expect(client.infer(input)).rejects.toBeInstanceOf(OverpayOutputError);
        // one new order per retry, as before there were keys
        expect(o.orders).toHaveLength(orders);
        if (restart) client = o.client();
      }
      o.state.ends = "delivered";
      expect((await client.infer(input)).orderId).toBe("ord-4");
      expect(o.orders).toHaveLength(4);
    },
  );

  it.each<Ends>(["unpaid", "invalid"])("an order that ended %s makes way for a new one", async (ends) => {
    const o = overpay();
    o.state.ends = ends;
    const client = o.client();
    await expect(client.infer(input)).rejects.toThrow();
    o.state.ends = "delivered";
    expect((await client.infer(input)).output).toMatch(/^answer /);
  });

  it("another call or another text has its own order, and the key does not show the call id", async () => {
    const o = overpay();
    const client = o.client();
    await client.infer(input);
    await client.infer({ ...input, callId: "testcall0002" });
    await client.infer({ ...input, prompt: "Translate this." });
    expect(o.orders).toHaveLength(3);
    expect(new Set(o.keys).size).toBe(3);
    for (const key of o.keys) expect(key).toMatch(/^[0-9a-f]{64}$/);
  });

  it("sends no key when there is no call", async () => {
    const o = overpay();
    await o.client().infer({ model: input.model, prompt: input.prompt });
    expect(o.keys).toEqual([null]);
  });
});

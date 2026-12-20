import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveClient, isModelDown, watchOutages } from "@/features/overpay";

const config = { apiUrl: "https://overpay.test/api/v1", apiKey: "test-key", model: "openai/gpt-5-mini" };
const order = (fulfillment_status: string, extra: object = {}) => ({
  status: 201,
  body: {
    data: { id: "ord-1", fulfillment_status, fulfillment_error: null, settled_amount_cents: 0.3, ...extra },
    payment: { status: "fully_paid" },
  },
});
const delivered = (content: object) => order("delivered", { delivered_content: JSON.stringify(content) });
const DOWN = order("rejected", { rejection: { reason_code: "upstream_unavailable" } });
const WORKS = delivered({ description: "A summary." });

type Reply = { status: number; body: unknown } | "hangs" | "unreachable";

/** Places one order that ends with this reply, through a client made for it, as another route bundle would. */
async function place(reply: Reply) {
  const answer = (async (_url: string, init: RequestInit) => {
    if (reply === "unreachable") throw new Error("connection refused");
    if (reply === "hangs") return new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  }) as typeof fetch;
  const client = watchOutages(createLiveClient({ config, fetch: answer, pollMs: 1, timeoutMs: reply === "hangs" ? 50 : 5_000 }));
  return client.infer({ model: config.model, prompt: "Summarise this." }).then(() => "served", () => "failed");
}

describe("model outage", () => {
  beforeEach(async () => void (await place(WORKS)));
  afterEach(() => void vi.useRealTimers());

  it("is off until an order fails", () => expect(isModelDown()).toBe(false));

  it.each<[string, Reply]>([
    ["a rejected order", DOWN],
    ["a failed order", order("failed", { fulfillment_error: "upstream_unavailable" })],
    ["a delivered provider error", delivered({ error: true, reason_code: "upstream_unavailable" })],
    ["a server error", { status: 503, body: { error: "down", code: "down" } }],
    ["no connection", "unreachable"],
    ["a timeout", "hangs"],
  ])("%s turns it on, and a delivered order turns it off", async (_, reply) => {
    expect(await place(reply)).toBe("failed");
    expect(isModelDown()).toBe(true);
    expect(await place(WORKS)).toBe("served");
    expect(isModelDown()).toBe(false);
  });

  it.each<[string, Reply]>([
    ["a wrong key", { status: 401, body: {} }],
    ["no credits", { status: 402, body: { error: "no", code: "insufficient_credits" } }],
    ["a bad request", { status: 422, body: { error: "no", code: "invalid" } }],
    ["an unsupported input", order("rejected", { rejection: { reason_code: "unsupported_input" } })],
    ["a refused prompt", delivered({ description: "I cannot help.", usage: { completion_tokens: 0 } })],
  ])("%s leaves the last outcome in place", async (_, reply) => {
    expect(await place(reply)).toBe("failed");
    expect(isModelDown()).toBe(false);
    await place(DOWN);
    await place(reply);
    expect(isModelDown()).toBe(true);
  });

  it("stops 30 minutes after the last failure", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await place(DOWN);
    vi.advanceTimersByTime(30 * 60_000 - 1);
    expect(isModelDown()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isModelDown()).toBe(false);
  });
});

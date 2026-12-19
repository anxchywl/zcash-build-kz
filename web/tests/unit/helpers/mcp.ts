// Shared by the mcp-*.test.ts files: a fake paid API, a fake wallet and the tool between them.
import { expect, vi } from "vitest";
import fixture from "../../../fixtures/api/challenge.json";
import paid from "../../../fixtures/api/paid.json";
import { createPayTool, type PayToolOptions } from "@/features/agent";
import { PAYMENT_HEADER, PaymentPayloadSchema } from "@/features/paywall";

export const TXID = "ab".repeat(32);
export const ORIGIN = "https://api.test";
export const URL_ = `${ORIGIN}/api/summarize`;
export const COST = 110_000;
export const json = (body: unknown, status = 200) => Response.json(body, { status });
export const tick = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

let calls = 0;
export const served = (id: string) => json({ ...paid, call: { ...paid.call, id } });
export const sentCallId = (init?: RequestInit) => {
  const payment = new Headers(init?.headers).get(PAYMENT_HEADER);
  return payment && PaymentPayloadSchema.parse(JSON.parse(Buffer.from(payment, "base64url").toString())).payload.callId;
};
export function challenge(over: object = {}, extra: object = {}) {
  const base = fixture.accepts[0];
  const callId = `mcp${String(++calls).padStart(9, "0")}`;
  return { ...fixture, accepts: [{ ...base, ...over, extra: { ...base.extra, callId, ...extra } }] };
}

type Seen = { url: string; callId: string | null; body: string };
/** An API that asks for a new payment each time, and the tool in front of it. */
export function setup(over: Partial<PayToolOptions> = {}, answer: (callId: string) => Response | Promise<Response> = served, price: () => Response = () => json(challenge(), 402)) {
  const seen: Seen[] = [];
  const log: string[] = [];
  const wallet = { waitForNotes: vi.fn(async () => {}), send: vi.fn(async () => ({ txid: TXID })) };
  const fakeFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    init?.signal?.throwIfAborted();
    const callId = sentCallId(init);
    seen.push({ url: String(url), callId, body: await new Response(init?.body).text() });
    expect(init?.redirect).toBe("manual");
    return callId ? answer(callId) : price();
  }) as typeof fetch;
  const tool = createPayTool({
    origins: [ORIGIN], maxZat: 200_000, sessionZat: 1_000_000, network: "test", wallet,
    log: (line) => log.push(line), fetch: fakeFetch, pollMs: 1, timeoutMs: 30, replyMs: 200, ...over,
  });
  const run = async (args: object = {}, signal = new AbortController().signal, progress: (message: string) => void = () => {}) => {
    const { content, isError } = await tool.call({ url: URL_, body: { text: "hello" }, ...args }, { signal, progress });
    return { isError, text: content[0].text, data: JSON.parse(content[0].text) };
  };
  return { tool, run, wallet, seen, log };
}

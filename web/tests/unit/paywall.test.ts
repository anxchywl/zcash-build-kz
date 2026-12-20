import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Call, CallResult, CreateCallInput } from "@/features/payments";
import { ChainUnavailableError } from "@/lib/zcash";

const store = vi.hoisted(() => ({ calls: new Map<string, Call>(), next: 0, chainDown: false }));
const clone = (call: Call): Call => structuredClone(call);

vi.mock("@/features/payments", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/features/payments")>();
  const chainCheck = () => {
    if (store.chainDown) throw new ChainUnavailableError("zecd down");
  };
  return {
    ...real,
    createCall: async (input: CreateCallInput): Promise<Call> => {
      chainCheck();
      const id = `tc${String(store.next++).padStart(10, "0")}`;
      const createdAt = Math.floor(Date.now() / 1000);
      const call = real.CallSchema.parse({
        id, route: input.route, network: "test",
        address: "utest1fixtureaddressaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        amountZat: input.amountZat, memo: `z402:${id}`, requestHash: input.requestHash,
        minConfirmations: input.minConfirmations, createdAt, expiresAt: createdAt + input.ttlSeconds,
        payment: { status: "requested", paidZat: 0, txids: [], seenAt: null, confirmedAt: null, height: null, late: false },
        servedAt: null, result: null,
      });
      store.calls.set(id, call);
      return clone(call);
    },
    getCall: async (id: string) => (store.calls.has(id) ? clone(store.calls.get(id)!) : null),
    refreshCall: async (id: string) => {
      chainCheck();
      return store.calls.has(id) ? clone(store.calls.get(id)!) : null;
    },
    markServed: async (id: string, result: CallResult) => {
      const call = store.calls.get(id)!;
      if (call.servedAt === null) Object.assign(call, { servedAt: Math.floor(Date.now() / 1000), result });
      return clone(call);
    },
  };
});

const { challengeLimiter, withPaywall, PaymentChallengeSchema, PaidResponseSchema, ApiErrorSchema, SummarizeRequestSchema } =
  await import("@/features/paywall");

const handler = vi.fn(async (_req: Request, { body }: { body: { text: string } }) => ({
  output: `summary of ${body.text}`, model: "test-model", costCents: 0.1,
}));
const POST = withPaywall(handler, {
  route: "summarize", priceZat: 100_000, schema: SummarizeRequestSchema, description: "One summary",
});

const header = (callId: string, network = "zcash-testnet") =>
  Buffer.from(JSON.stringify({ x402Version: 1, scheme: "zcash-shielded", network, payload: { callId } })).toString("base64url");

function request(body: unknown, opts: { payment?: string; ip?: string; length?: number } = {}): Request {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": opts.ip ?? "10.0.0.1" };
  if (opts.payment) headers["x-payment"] = opts.payment;
  if (opts.length) headers["content-length"] = String(opts.length);
  return new Request("http://localhost/api/summarize", {
    method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const LIMIT = 64 * 1024;

/** A request whose body is served chunk by chunk, recording how far it was read. */
function streamed(chunks: Uint8Array[], headers: Record<string, string> = {}) {
  const seenBy = { pulls: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks[seenBy.pulls++];
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
    cancel() {
      seenBy.cancelled = true;
    },
  }, { highWaterMark: 0 });
  const init = { method: "POST", headers: { "x-forwarded-for": "10.0.0.1", ...headers }, body, duplex: "half" };
  return { req: new Request("http://localhost/api/summarize", init), seenBy };
}

async function expectTooLarge(res: Response): Promise<void> {
  expect(res.status).toBe(413);
  expect(ApiErrorSchema.parse(await res.json())).toEqual({ error: "Request body is too large" });
  expect(store.calls.size).toBe(0);
}

async function issue(text = "hello"): Promise<string> {
  const res = await POST(request({ text }));
  return PaymentChallengeSchema.parse(await res.json()).accepts[0].extra.callId;
}

function pay(id: string, patch: Partial<Call["payment"]>, call: Partial<Call> = {}): void {
  const stored = store.calls.get(id)!;
  Object.assign(stored, call, { payment: { ...stored.payment, ...patch } });
}
const seen = { status: "seen", paidZat: 100_000, seenAt: 1_766_152_804 } as const;

beforeEach(() => {
  store.calls.clear();
  store.chainDown = false;
  challengeLimiter.reset();
  handler.mockClear();
});

describe("confirmations by default", () => {
  const options = { route: "summarize", priceZat: 100_000, schema: SummarizeRequestSchema, description: "One summary" };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["test", undefined, 0],
    ["main", undefined, 1],
    ["main", 0, 0],
    ["main", 3, 3],
    ["test", 2, 2],
  ])("%snet with the option %s asks for %i", async (network, minConfirmations, want) => {
    vi.stubEnv("ZCASH_NETWORK", network);
    vi.resetModules();
    const paywall = await import("@/features/paywall");
    const route = paywall.withPaywall(handler, { ...options, minConfirmations });
    expect(paywall.priceList([route]).paid[0].minConfirmations).toBe(want);
    const id = `tc${String(store.next).padStart(10, "0")}`;
    await route(request({ text: "hello" }));
    expect(store.calls.get(id)?.minConfirmations).toBe(want);
  });
});

describe("withPaywall", () => {
  it("402: no header gives an x402 challenge", async () => {
    const res = await POST(request({ text: "hello" }));
    expect(res.status).toBe(402);
    const { accepts, error } = PaymentChallengeSchema.parse(await res.json());
    expect(error).toBe("Payment required: 0.001 TAZ to a shielded address, one per call");
    expect(accepts[0]).toMatchObject({ scheme: "zcash-shielded", network: "zcash-testnet", maxAmountRequired: "100000", resource: "/api/summarize" });
    expect(accepts[0].extra).toMatchObject({ source: "fixture", minConfirmations: 0, feeHintZat: 10_000, status: "requested", missingZat: 0 });
    expect(accepts[0].extra.uri).toMatch(/^zcash:utest1.*amount=0\.001&memo=/);
    expect(handler).not.toHaveBeenCalled();
  });

  it("every 402 names the payment link and the call in WWW-Authenticate", async () => {
    const first = await POST(request({ text: "hi" }));
    const { uri, callId } = PaymentChallengeSchema.parse(await first.json()).accepts[0].extra;
    const expected = `Zcash-ZIP321 uri="${uri}", call="${callId}"`;
    expect(first.headers.get("www-authenticate")).toBe(expected);
    const unpaid = await POST(request({ text: "hi" }, { payment: header(callId) }));
    expect(unpaid.status).toBe(402);
    expect(unpaid.headers.get("www-authenticate")).toBe(expected);
  });

  it("402: retry before paying, and underpaid shows the missing zatoshi", async () => {
    const id = await issue();
    let res = await POST(request({ text: "hello" }, { payment: header(id) }));
    expect(res.status).toBe(402);
    expect(PaymentChallengeSchema.parse(await res.json()).accepts[0].extra.status).toBe("requested");
    pay(id, { status: "underpaid", paidZat: 40_000, seenAt: 1_766_152_804 });
    res = await POST(request({ text: "hello" }, { payment: header(id) }));
    const extra = PaymentChallengeSchema.parse(await res.json()).accepts[0].extra;
    expect(extra).toMatchObject({ status: "underpaid", missingZat: 60_000 });
    expect(extra.uri).toContain("amount=0.0006");
  });

  it("400: empty text, non-JSON body, malformed or wrong-network X-PAYMENT", async () => {
    for (const req of [
      request({ text: "   " }),
      request("not json"),
      request({ text: "hi" }, { payment: "%%%" }),
      request({ text: "hi" }, { payment: Buffer.from('{"x402Version":1,"scheme":"exact"}').toString("base64url") }),
      request({ text: "hi" }, { payment: header("abcdefabcdef", "zcash-mainnet") }),
    ]) {
      const res = await POST(req);
      expect(res.status).toBe(400);
      ApiErrorSchema.parse(await res.json());
    }
  });

  it("413: text over 8000 characters", async () => {
    expect((await POST(request({ text: "a".repeat(8001) }))).status).toBe(413);
  });

  it("413: content-length over the limit, without reading the body", async () => {
    const { req, seenBy } = streamed([new TextEncoder().encode('{"text":"hi"}')], { "content-length": String(LIMIT + 1) });
    await expectTooLarge(await POST(req));
    expect(seenBy.pulls).toBe(0);
  });

  it.each([["missing", undefined], ["false", "10"], ["malformed", "abc"]])(
    "413: %s content-length stops at the limit and cancels the stream",
    async (_name, length) => {
      const chunks = Array.from({ length: 100 }, () => new Uint8Array(16 * 1024).fill(0x20));
      const { req, seenBy } = streamed(chunks, length === undefined ? {} : { "content-length": length });
      await expectTooLarge(await POST(req));
      expect(seenBy).toEqual({ pulls: 5, cancelled: true });
    },
  );

  it("402 for a body of exactly 64 KiB, 413 for one byte more", async () => {
    const exact = JSON.stringify({ text: "hello" }).padEnd(LIMIT, " ");
    expect((await POST(request(exact, { length: LIMIT }))).status).toBe(402);
    expect((await POST(streamed([new TextEncoder().encode(exact)]).req)).status).toBe(402);
    store.calls.clear();
    await expectTooLarge(await POST(request(`${exact} `)));
  });

  it("decodes UTF-8 split across chunks to the same request hash", async () => {
    const text = "Қазақстан \u{1F6E1} €";
    const id = await issue(text);
    pay(id, seen);
    const bytes = Array.from(new TextEncoder().encode(JSON.stringify({ text })), (byte) => Uint8Array.of(byte));
    const res = await POST(streamed(bytes, { "x-payment": header(id) }).req);
    expect(res.status).toBe(200);
    expect((await res.json()).output).toBe(`summary of ${text}`);
  });

  it("400: a bad X-PAYMENT is answered before the body is read", async () => {
    const { req, seenBy } = streamed([], { "x-payment": "%%%", "content-length": String(LIMIT + 1) });
    expect((await POST(req)).status).toBe(400);
    expect(seenBy.pulls).toBe(0);
  });

  it("429: a forged first x-forwarded-for entry does not get a new limit", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await POST(request({ text: "hi" }, { ip: `1.1.1.${i}, 10.0.0.1` }))).status).toBe(402);
    }
    expect((await POST(request({ text: "hi" }, { ip: "1.1.1.99, 10.0.0.1" }))).status).toBe(429);
  });

  it("429: more than 10 challenges per minute from one IP", async () => {
    for (let i = 0; i < 10; i++) expect((await POST(request({ text: "hi" }))).status).toBe(402);
    expect((await POST(request({ text: "hi" }))).status).toBe(429);
    expect((await POST(request({ text: "hi" }, { ip: "10.0.0.2" }))).status).toBe(402);
  });

  it("404: unknown call id", async () => {
    expect((await POST(request({ text: "hi" }, { payment: header("zzzzzzzzzzzz") }))).status).toBe(404);
  });

  it("stores a keyed hash: the same body maps to one call, a plain SHA-256 of the text does not match", async () => {
    const a = await issue("known text");
    const b = await issue("known text");
    const stored = store.calls.get(a)!.requestHash;
    expect(store.calls.get(b)!.requestHash).toBe(stored);
    expect(stored).toMatch(/^[0-9a-f]{64}$/);
    expect(stored).not.toBe(createHash("sha256").update('{"text":"known text"}').digest("hex"));
  });

  it("409: body differs from the one the call was issued for", async () => {
    const id = await issue("hello");
    pay(id, seen);
    expect((await POST(request({ text: "other" }, { payment: header(id) }))).status).toBe(409);
    expect(handler).not.toHaveBeenCalled();
  });

  it("410: expired with nothing seen", async () => {
    const id = await issue();
    pay(id, { status: "expired" });
    expect((await POST(request({ text: "hello" }, { payment: header(id) }))).status).toBe(410);
  });

  it("410: served result purged after 24 hours", async () => {
    const id = await issue();
    pay(id, seen, { servedAt: 1_766_152_806, result: { model: "m", costCents: 0.1, output: "" } });
    const res = await POST(request({ text: "hello" }, { payment: header(id) }));
    expect(res.status).toBe(410);
    expect((await res.json()).hint).toBe("The result was deleted 24 hours after it was served");
  });

  it("200: paid at 0-conf runs the handler once; a second retry gets the stored result", async () => {
    const id = await issue();
    pay(id, seen);
    const first = await POST(request({ text: "hello" }, { payment: header(id) }));
    expect(first.status).toBe(200);
    const body = PaidResponseSchema.parse(await first.json());
    expect(body).toMatchObject({ output: "summary of hello", receiptUrl: `/calls/${id}` });
    expect(first.headers.get("zatoll-receipt")).toBe(`/calls/${id}`);
    expect(body.call).not.toHaveProperty("address");
    const second = await POST(request({ text: "hello" }, { payment: header(id) }));
    expect(PaidResponseSchema.parse(await second.json()).output).toBe("summary of hello");
    expect(second.headers.get("zatoll-receipt")).toBe(`/calls/${id}`);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("200: two concurrent retries run the handler once and get the same result", async () => {
    const id = await issue();
    pay(id, seen);
    const [a, b] = await Promise.all([1, 2].map(() => POST(request({ text: "hello" }, { payment: header(id) }))));
    expect([a.status, b.status]).toEqual([200, 200]);
    expect((await a.json()).output).toBe((await b.json()).output);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("502: handler fails, the call stays paid and a retry serves it", async () => {
    const id = await issue();
    pay(id, seen);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    handler.mockRejectedValueOnce(new Error("overpay\n402"));
    const res = await POST(request({ text: "hello" }, { payment: header(id) }));
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.hint).toBe("Payment is kept. Retry with the same call id.");
    expect(JSON.stringify(body)).not.toContain("overpay 402");
    expect(log.mock.calls).toEqual([[`call ${id} is paid, but summarize failed: overpay 402`]]);
    log.mockRestore();
    expect(store.calls.get(id)!.servedAt).toBeNull();
    expect((await POST(request({ text: "hello" }, { payment: header(id) }))).status).toBe(200);
  });

  it("503: chain unavailable never gives a paid state", async () => {
    const id = await issue();
    pay(id, seen);
    store.chainDown = true;
    expect((await POST(request({ text: "hello" }))).status).toBe(503);
    expect((await POST(request({ text: "hello" }, { payment: header(id) }))).status).toBe(503);
    expect(handler).not.toHaveBeenCalled();
  });

  it("200: a served call answers from the store while the chain is down", async () => {
    const id = await issue();
    pay(id, seen);
    expect((await POST(request({ text: "hello" }, { payment: header(id) }))).status).toBe(200);
    store.chainDown = true;
    expect((await POST(request({ text: "hello" }, { payment: header(id) }))).status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it, vi } from "vitest";
import fixture from "../../fixtures/api/challenge.json";
import paid from "../../fixtures/api/paid.json";
import { PaidCallError, payingFetch, PaymentRefusedError, PaymentUncertainError, zecdSpendClient } from "@/features/agent";
import { CALL_HEADER } from "@/features/paywall";
import { ChainRpcError, ChainUnavailableError } from "@/lib/zcash";

const TXID = "ab".repeat(32);
const API = "http://api.test/api/summarize";
const INIT = { method: "POST", body: JSON.stringify({ text: "hello" }) };
const MAINNET_ADDRESS = "u1" + "a".repeat(60);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const down = (): Response => {
  throw new TypeError("fetch failed");
};

// payingFetch remembers call ids for the life of the process, so every test gets its own
let calls = 0;
const challenge = (over: object = {}) => ({ ...fixture, callId: `test${String(++calls).padStart(8, "0")}`, ...over });

function setup(body: ReturnType<typeof challenge>, answers: Array<() => Response>) {
  const spend = { send: vi.fn(async () => ({ txid: TXID })) };
  const retries: string[] = [];
  const bodies: string[] = [];
  const fakeFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    const id = new Headers(init?.headers).get(CALL_HEADER);
    bodies.push(await new Response(init?.body).text());
    if (!id) return json(body, 402);
    const answer = answers[Math.min(retries.length, answers.length - 1)];
    retries.push(id);
    return answer();
  }) as typeof fetch;
  const opts = { spend, maxZat: 200_000, network: "test" as const, pollMs: 1, timeoutMs: 1000, fetch: fakeFetch };
  return { spend, retries, bodies, opts };
}

describe("payingFetch", () => {
  it("pays once, retries with the call header and the same body until 200", async () => {
    const c = challenge();
    const t = setup(c, [() => json(c, 402), () => json({ error: "model failed" }, 502), down, () => json(paid)]);
    const events: string[] = [];
    const res = await payingFetch(API, INIT, { ...t.opts, onEvent: (e) => events.push(e.type) });
    expect(await res.json()).toEqual(paid);
    expect(t.spend.send).toHaveBeenCalledExactlyOnceWith({ address: c.address, amountZat: 100_000, memo: c.memo });
    expect(t.retries).toEqual(Array(4).fill(c.callId));
    expect(new Set(t.bodies)).toEqual(new Set([INIT.body]));
    expect(events).toEqual(["challenge", "paid", "seen"]);
  });

  it.each([
    ["a price over maxZat", {}, { maxZat: 99_999 }],
    ["a limit that is not a number", {}, { maxZat: Number.NaN }],
    ["a challenge for another network", { network: "main" }, {}],
    ["a mainnet address on testnet", { address: MAINNET_ADDRESS }, {}],
    ["a transparent address", { address: "tm" + "a".repeat(33) }, {}],
    ["a 402 that is not z402", { version: "x402" }, {}],
  ])("refuses %s before paying", async (_name, over, limits) => {
    const t = setup(challenge(over), [() => json(paid)]);
    await expect(payingFetch(API, INIT, { ...t.opts, ...limits })).rejects.toBeInstanceOf(PaymentRefusedError);
    expect(t.spend.send).not.toHaveBeenCalled();
  });

  it.each([409, 410])("stops on %i", async (status) => {
    const t = setup(challenge(), [() => json({ error: "no" }, status)]);
    expect((await payingFetch(API, INIT, t.opts)).status).toBe(status);
    expect(t.retries).toHaveLength(1);
    expect(t.spend.send).toHaveBeenCalledOnce();
  });

  it("times out with the call id and txid after one payment", async () => {
    const c = challenge();
    const t = setup(c, [() => json(c, 402)]);
    const err = await payingFetch(API, INIT, { ...t.opts, timeoutMs: 20 }).catch((e) => e);
    expect(err).toBeInstanceOf(PaidCallError);
    expect(err).toMatchObject({ callId: c.callId, txid: TXID });
    expect(err.message).toContain(c.callId);
    expect(err.message).toContain(TXID);
    expect(t.spend.send).toHaveBeenCalledOnce();
  });

  it("times out when the retry request hangs", async () => {
    const t = setup(challenge(), []);
    const hanging = ((url: string, init: RequestInit) =>
      new Headers(init.headers).has(CALL_HEADER)
        ? new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))))
        : t.opts.fetch(url, init)) as typeof fetch;
    const opts = { ...t.opts, fetch: hanging, timeoutMs: 20 };
    await expect(payingFetch(API, INIT, opts)).rejects.toMatchObject({ txid: TXID });
  });

  it("never pays twice for one call id", async () => {
    const t = setup(challenge(), [() => json(paid)]);
    await payingFetch(API, INIT, t.opts);
    await expect(payingFetch(API, INIT, t.opts)).rejects.toBeInstanceOf(PaymentRefusedError);
    expect(t.spend.send).toHaveBeenCalledOnce();
  });

  it("does not pay when the request already names a call", async () => {
    const c = challenge();
    const t = setup(c, [() => json(c, 402)]);
    const res = await payingFetch(API, { ...INIT, headers: { [CALL_HEADER]: c.callId } }, t.opts);
    expect(res.status).toBe(402);
    expect(t.spend.send).not.toHaveBeenCalled();
  });

  it("passes a wallet error through and stops", async () => {
    const t = setup(challenge(), [() => json(paid)]);
    t.spend.send.mockRejectedValue(new ChainRpcError(-6, "empty"));
    await expect(payingFetch(API, INIT, t.opts)).rejects.toEqual(new ChainRpcError(-6, "empty"));
    expect(t.retries).toEqual([]);
  });

  it("names the call when the payment may have gone out", async () => {
    const c = challenge();
    const t = setup(c, [() => json(paid)]);
    t.spend.send.mockRejectedValue(new PaymentUncertainError("opid-1", "no status"));
    const err = await payingFetch(API, INIT, t.opts).catch((e) => e);
    expect(err).toMatchObject({ callId: c.callId, txid: null });
    expect(err.message).toContain("may have gone out (opid-1)");
    expect(t.spend.send).toHaveBeenCalledOnce();
  });
});

describe("zecdSpendClient", () => {
  const cfg = { rpcUrl: "http://zecd", healthUrl: "", wallet: "payer", user: "u", password: "p" };
  const REQ = { address: fixture.address, amountZat: 1, memo: "z402:abc" };
  const ok = (result: unknown) => json({ result, error: null });
  const op = (over: object) => () => ok([{ id: "opid-1", ...over }]);
  const accepted = () => ok("opid-1");
  const empty = op({ status: "failed", error: { code: -6, message: "Insufficient funds" } });

  function client(sendmany: () => Response, statuses: Array<() => Response>) {
    const seen: Array<{ url: string; method: string; params: unknown[] }> = [];
    let polls = 0;
    const fake = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const { method, params } = JSON.parse(String(init?.body));
      seen.push({ url: String(url), method, params });
      if (method === "getnewaddress") return ok("utest1from");
      if (method === "z_sendmany") return sendmany();
      return statuses[Math.min(polls++, statuses.length - 1)]();
    }) as typeof fetch;
    const sends = () => seen.filter((r) => r.method === "z_sendmany");
    return { sends, spend: zecdSpendClient(cfg, { pollMs: 1, timeoutMs: 20, fetch: fake }) };
  }

  it("sends an exact decimal amount and a hex memo, then polls until success", async () => {
    const t = client(accepted, [op({ status: "executing" }), down, op({ status: "success", result: { txid: TXID } })]);
    expect(await t.spend.send(REQ)).toEqual({ txid: TXID });
    const output = { address: REQ.address, amount: "0.00000001", memo: "7a3430323a616263" };
    expect(t.sends()).toEqual([
      { url: "http://zecd/wallet/payer", method: "z_sendmany", params: ["utest1from", [output]] },
    ]);
  });

  it("names the faucet when the testnet wallet is empty, and not on mainnet", async () => {
    const err = await client(accepted, [empty]).spend.send(REQ).catch((e) => e);
    expect(err).toBeInstanceOf(ChainRpcError);
    expect(err.code).toBe(-6);
    expect(err.message).toContain("https://faucet.testnet.valargroup.dev");
    const main = await client(accepted, [empty]).spend.send({ ...REQ, address: MAINNET_ADDRESS }).catch((e) => e);
    expect(main.code).toBe(-6);
    expect(main.message).not.toContain("faucet");
  });

  it("surfaces the zecd error of a failed operation", async () => {
    const t = client(accepted, [op({ status: "failed", error: { code: -4, message: "no spending key" } })]);
    await expect(t.spend.send(REQ)).rejects.toEqual(new ChainRpcError(-4, "no spending key"));
  });

  it.each([
    ["z_sendmany gets no answer", down, op({ status: "queued" })],
    ["the operation never finishes", accepted, op({ status: "executing" })],
    ["zecd stays down after the opid", accepted, down],
    ["zecd forgot the operation", accepted, () => ok([])],
    ["success has no txid", accepted, op({ status: "success" })],
  ])("says the payment may have gone out when %s", async (_name, sendmany, status) => {
    const t = client(sendmany, [status]);
    await expect(t.spend.send(REQ)).rejects.toBeInstanceOf(PaymentUncertainError);
    expect(t.sends()).toHaveLength(1);
  });

  it("reports an unreachable zecd as not sent", async () => {
    const spend = zecdSpendClient(cfg, { fetch: (async () => down()) as typeof fetch });
    await expect(spend.send(REQ)).rejects.toBeInstanceOf(ChainUnavailableError);
  });
});

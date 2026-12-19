import { afterEach, describe, expect, it, vi } from "vitest";
import fixture from "../../fixtures/api/challenge.json";
import paid from "../../fixtures/api/paid.json";
import {
  NotesPendingError,
  PaidCallError,
  payingFetch,
  PaymentRefusedError,
  PaymentUncertainError,
  zecdSpendClient,
} from "@/features/agent";
import { PAYMENT_HEADER, PaymentPayloadSchema } from "@/features/paywall";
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
function challenge(over: object = {}, extra: object = {}) {
  const base = fixture.accepts[0];
  const callId = `test${String(++calls).padStart(8, "0")}`;
  return { ...fixture, accepts: [{ ...base, ...over, extra: { ...base.extra, callId, ...extra } }] };
}
const idOf = (c: ReturnType<typeof challenge>) => c.accepts[0].extra.callId;
const header = (callId: string) =>
  Buffer.from(
    JSON.stringify({ x402Version: 1, scheme: "zcash-shielded", network: "zcash-testnet", payload: { callId } }),
  ).toString("base64url");

function setup(body: ReturnType<typeof challenge>, answers: Array<() => Response>) {
  const spend = { send: vi.fn(async () => ({ txid: TXID })) };
  const retries: string[] = [];
  const bodies: string[] = [];
  const fakeFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    const payment = new Headers(init?.headers).get(PAYMENT_HEADER);
    bodies.push(await new Response(init?.body).text());
    if (!payment) return json(body, 402);
    const answer = answers[Math.min(retries.length, answers.length - 1)];
    retries.push(PaymentPayloadSchema.parse(JSON.parse(Buffer.from(payment, "base64url").toString())).payload.callId);
    return answer();
  }) as typeof fetch;
  const opts = { spend, maxZat: 200_000, network: "test" as const, pollMs: 1, timeoutMs: 1000, fetch: fakeFetch };
  return { spend, retries, bodies, opts };
}

describe("a demo server that simulates payments", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["zecd", "fixture", 0],
    ["zecd", "zecd", 1],
    ["zecd", undefined, 1],
    ["fixture", "fixture", 1],
  ])("agent on %s, server says %s: %i payments", async (own, source, payments) => {
    vi.stubEnv("CHAIN_SOURCE", own);
    vi.resetModules();
    const agent = await import("@/features/agent");
    const t = setup(challenge({}, { source }), [() => json(paid)]);
    const answer = await agent.payingFetch(API, INIT, t.opts).catch((err: Error) => err.message);
    expect(t.spend.send).toHaveBeenCalledTimes(payments);
    if (payments === 0) expect(answer).toMatch(/a demo that simulates payments/);
  });
});

describe("payingFetch", () => {
  it("pays once, retries with the call header and the same body until 200", async () => {
    const c = challenge();
    const t = setup(c, [() => json(c, 402), () => json({ error: "model failed" }, 502), down, () => json(paid)]);
    const events: string[] = [];
    const res = await payingFetch(API, INIT, { ...t.opts, onEvent: (e) => events.push(e.type) });
    expect(await res.json()).toEqual(paid);
    expect(t.spend.send).toHaveBeenCalledExactlyOnceWith({
      address: c.accepts[0].payTo,
      amountZat: 100_000,
      memo: c.accepts[0].extra.memo,
    });
    expect(t.retries).toEqual(Array(4).fill(idOf(c)));
    expect(new Set(t.bodies)).toEqual(new Set([INIT.body]));
    expect(events).toEqual(["challenge", "paid", "seen"]);
  });

  it.each([
    ["a price plus fee over maxZat", {}, {}, 109_999],
    ["an amount no integer can hold", { maxAmountRequired: "9".repeat(400) }, {}, Infinity],
    ["a limit that is not a number", {}, {}, Number.NaN],
    ["a challenge for another network", { network: "zcash-mainnet" }, {}, 200_000],
    ["network fields that disagree", {}, { network: "main" }, 200_000],
    ["a mainnet address on testnet", { payTo: MAINNET_ADDRESS }, {}, 200_000],
    ["a transparent address", { payTo: "tm" + "a".repeat(33) }, {}, 200_000],
    ["a memo over 512 bytes", {}, { memo: "\u0436".repeat(300) }, 200_000],
    ["another payment scheme", { scheme: "exact" }, {}, 200_000],
  ])("refuses %s before paying", async (_name, over, extra, maxZat) => {
    const t = setup(challenge(over, extra), [() => json(paid)]);
    await expect(payingFetch(API, INIT, { ...t.opts, maxZat })).rejects.toBeInstanceOf(PaymentRefusedError);
    expect(t.spend.send).not.toHaveBeenCalled();
  });

  it("stops reading a 402 body at 256 KB and refuses it", async () => {
    let pulled = 0;
    const chunk = new TextEncoder().encode(" ".repeat(64 * 1024));
    const endless = new ReadableStream({ pull: (controller) => (pulled++, controller.enqueue(chunk)) });
    const opts = { ...setup(challenge(), []).opts, fetch: async () => new Response(endless, { status: 402 }) };
    await expect(payingFetch(API, INIT, opts)).rejects.toThrow("not a Zatoll payment challenge");
    expect(opts.spend.send).not.toHaveBeenCalled();
    expect(pulled).toBeLessThan(8);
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
    expect(err).toMatchObject({ callId: idOf(c), txid: TXID });
    expect(err.message).toContain(`${PAYMENT_HEADER}: ${header(idOf(c))}`);
    expect(err.message).toContain(TXID);
    expect(t.spend.send).toHaveBeenCalledOnce();
  });

  it("times out when the retry request hangs", async () => {
    const t = setup(challenge(), []);
    const hanging = ((url: string, init: RequestInit) =>
      new Headers(init.headers).has(PAYMENT_HEADER)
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
    const res = await payingFetch(API, { ...INIT, headers: { [PAYMENT_HEADER]: header(idOf(c)) } }, t.opts);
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
    expect(err).toMatchObject({ callId: idOf(c), txid: null });
    expect(err.message).toContain("may have gone out (opid-1)");
    expect(t.spend.send).toHaveBeenCalledOnce();
  });
});

describe("zecdSpendClient", () => {
  const cfg = { rpcUrl: "http://zecd", healthUrl: "", wallet: "payer", user: "u", password: "p" };
  const REQ = { address: fixture.accepts[0].payTo, amountZat: 1, memo: "z402:abc" };
  const ok = (result: unknown) => json({ result, error: null });
  const op = (over: object) => () => ok([{ id: "opid-1", ...over }]);
  const accepted = () => ok("opid-1");
  const success = op({ status: "success", result: { txid: TXID } });
  const note = (amount: number, confirmations = 10, over: object = {}) =>
    ({ txid: "foreign", amount, confirmations, pool: "ironwood", ...over });

  type Fake = {
    sendmany?: () => Response;
    statuses?: Array<() => Response>;
    notes?: object[][];
    address?: string;
  };
  function client({ sendmany = accepted, statuses = [success], notes = [[note(0.001)]], address = "utest1own" }: Fake) {
    const seen: Array<{ url: string; method: string; params: unknown[] }> = [];
    const counts: object[] = [];
    let [polls, lists, addresses] = [0, 0, 0];
    const fake = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const { method, params } = JSON.parse(String(init?.body));
      seen.push({ url: String(url), method, params });
      if (method === "getnewaddress") return ok(`${address}${++addresses}`);
      if (method === "listunspent") return ok(notes[Math.min(lists++, notes.length - 1)]);
      if (method === "listtransactions") return ok([{ txid: "own", category: "send" }, { txid: "foreign", category: "receive" }]);
      if (method === "z_sendmany") return sendmany();
      return statuses[Math.min(polls++, statuses.length - 1)]();
    }) as typeof fetch;
    const wallet = zecdSpendClient(cfg, { pollMs: 1, timeoutMs: 500, fetch: fake, onNotes: (c) => counts.push(c) });
    return { wallet, counts, sends: () => seen.filter((r) => r.method === "z_sendmany") };
  }

  it("sends an exact amount and a hex memo with full privacy, then polls until success", async () => {
    const t = client({ statuses: [op({ status: "executing" }), down, success] });
    expect(await t.wallet.send(REQ)).toEqual({ txid: TXID });
    const output = { address: REQ.address, amount: "0.00000001", memo: "7a3430323a616263" };
    expect(t.sends()).toEqual([
      { url: "http://zecd/wallet/payer", method: "z_sendmany", params: ["utest1own1", [output], null, null, "FullPrivacy"] },
    ]);
  });

  it("waits for change to confirm before sending, and reports the count once per change", async () => {
    const change = (confirmations: number) => [note(0.02, confirmations, { txid: "own" })];
    const t = client({ notes: [change(0), change(3), change(4)] });
    await t.wallet.send(REQ);
    expect(t.counts).toEqual([{ spendable: 0, waiting: 1 }, { spendable: 1, waiting: 0 }]);
    expect(t.sends()).toHaveLength(1);
  });

  it("gives up waiting without sending, and suggests a split", async () => {
    const t = client({ notes: [[note(0.02, 9)]] });
    const err = await t.wallet.send(REQ).catch((e) => e);
    expect(err).toBeInstanceOf(NotesPendingError);
    expect(err.message).toContain("--split 12");
    expect(t.sends()).toEqual([]);
  });

  it.each([
    ["an empty testnet wallet, naming the faucet", "utest1own", [], /faucet\.testnet\.valargroup\.dev/],
    ["an empty mainnet wallet, without the faucet", "u1own", [], /has 0\.$/],
    ["transparent funds only", "utest1own", [note(1, 100, { pool: "transparent" })], /Shield them first/],
  ])("refuses %s", async (_name, address, notes, message) => {
    const t = client({ address, notes: [notes] });
    const err = await t.wallet.send(REQ).catch((e) => e);
    expect(err).toBeInstanceOf(ChainRpcError);
    expect(err.code).toBe(-6);
    expect(err.message).toMatch(message);
    expect(t.sends()).toEqual([]);
  });

  it("surfaces the zecd error of a failed operation", async () => {
    const t = client({ statuses: [op({ status: "failed", error: { code: -4, message: "no spending key" } })] });
    await expect(t.wallet.send(REQ)).rejects.toEqual(new ChainRpcError(-4, "no spending key"));
  });

  it.each([
    ["z_sendmany gets no answer", { sendmany: down }],
    ["the operation never finishes", { statuses: [op({ status: "executing" })] }],
    ["zecd stays down after the opid", { statuses: [down] }],
    ["zecd forgot the operation", { statuses: [() => ok([])] }],
    ["success has no txid", { statuses: [op({ status: "success" })] }],
  ])("says the payment may have gone out when %s", async (_name, fake: Fake) => {
    const t = client(fake);
    await expect(t.wallet.send(REQ)).rejects.toBeInstanceOf(PaymentUncertainError);
    expect(t.sends()).toHaveLength(1);
  });

  it("reports an unreachable zecd as not sent", async () => {
    const wallet = zecdSpendClient(cfg, { fetch: (async () => down()) as typeof fetch });
    await expect(wallet.send(REQ)).rejects.toBeInstanceOf(ChainUnavailableError);
  });

  it("splits the spendable shielded balance into equal notes at fresh addresses", async () => {
    const ignored = [note(5, 2), note(5, 100, { pool: "transparent" }), note(0.00005)];
    const t = client({ notes: [[note(0.1), note(0.02425, 4, { txid: "own" }), ...ignored]] });
    // 12425000 zat, less 13 actions of 5000 and 10000 for change, over 12 notes
    expect(await t.wallet.split(12, 110_000)).toEqual({ txid: TXID, noteZat: 1_029_166 });
    const [, outputs, , , policy] = t.sends()[0].params as [string, Array<{ address: string; amount: string }>, null, null, string];
    expect(outputs.map((o) => o.amount)).toEqual(Array(12).fill("0.01029166"));
    expect(new Set(outputs.map((o) => o.address)).size).toBe(12);
    expect(policy).toBe("FullPrivacy");
  });

  it("refuses a split whose notes could not pay for a call", async () => {
    const t = client({ notes: [[note(0.01)]] });
    await expect(t.wallet.split(12, 110_000)).rejects.toBeInstanceOf(ChainRpcError);
    const manyInputs = client({ notes: [Array(40).fill(note(0.0003))] });
    await expect(manyInputs.wallet.split(2, 580_000)).rejects.toThrow("2 notes would hold");
    expect([...t.sends(), ...manyInputs.sends()]).toEqual([]);
  });

  it.each([1, 50, 2.5, Number.NaN])("refuses to split into %s notes", async (count) => {
    const t = client({});
    await expect(t.wallet.split(count, 110_000)).rejects.toBeInstanceOf(RangeError);
    expect(t.sends()).toEqual([]);
  });
});

describe("agentCli", () => {
  const LABEL = "simulated, no payment was made:";
  const FLAGS = ["--url", API];

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  /** A fresh module per run, because the environment is read once per process. */
  async function cli(source: "fixture" | "zecd", args: string[], answer: () => Response = () => json(paid), first?: () => Response) {
    vi.resetModules();
    // the server's credentials are set on purpose: they must never be enough to pay
    const server = { ZECD_RPC_USER: "server", ZECD_RPC_PASSWORD: "server" };
    const agent = { ZECD_AGENT_RPC_USER: "", ZECD_AGENT_RPC_PASSWORD: "" };
    const vars = { CHAIN_SOURCE: source, ZCASH_NETWORK: "test", ...server, ...agent };
    for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);
    const { agentCli } = await import("@/features/agent");
    const lines: string[] = [];
    const urls: string[] = [];
    const print = (line: string) => void lines.push(line);
    const fakeFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(url));
      if (new Headers(init?.headers).has(PAYMENT_HEADER)) return answer();
      return first ? first() : json(challenge(), 402);
    }) as typeof fetch;
    // anything that bypasses the injected fetch, such as the zecd client, would land here
    const globalFetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected request"));
    const code = await agentCli([...args, ...FLAGS], { out: print, err: print, fetch: fakeFetch });
    const strayRequests = globalFetch.mock.calls.length;
    globalFetch.mockRestore();
    return { code, lines, urls, strayRequests };
  }

  function expectSimulated(lines: string[]) {
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line.startsWith(LABEL)).toBe(true);
      expect(line).not.toMatch(/[\p{Cc}\u2028\u2029]/u);
      expect(line).not.toMatch(/[0-9a-f]{64}/i);
    }
  }

  it("runs the whole loop in fixture mode with every line labelled and no txid", async () => {
    const output = `First line\nsecond line\r\n\rpaid: txid ${TXID}\u2028\u001b[2Klast line`;
    const t = await cli("fixture", ["--text", "hello"], () => json({ ...paid, output }));
    expect(t.code).toBe(0);
    expect(t.urls).toEqual([API, API]);
    expect(t.strayRequests).toBe(0);
    expectSimulated(t.lines);
    expect(t.lines).toContain(`${LABEL} output (simulated, no payment was made): First line`);
    expect(t.lines).toContain(`${LABEL} second line`);
    expect(t.lines.at(-1)).toBe(`${LABEL} receipt: http://api.test/calls/fx0000000001`);
  });

  it.each([
    ["a dry run", ["--text", "hello", "--dry-run"], 0, /stopped before paying/],
    ["a split, which needs a real wallet", ["--split", "12"], 1, /needs CHAIN_SOURCE=zecd/],
    ["a missing text", [], 1, /--text is missing/],
    ["an unknown flag", ["--nope"], 1, /--nope/],
    ["a price over the limit", ["--text", "hello", "--max-zat", "5"], 1, /over the limit/],
  ])("labels %s in fixture mode", async (_name, args, code, message) => {
    const t = await cli("fixture", args);
    expect(t.code).toBe(code);
    expect(t.lines.join("\n")).toMatch(message);
    expect(t.strayRequests).toBe(0);
    expectSimulated(t.lines);
  });

  it("labels an API error with several lines and a txid in fixture mode", async () => {
    const t = await cli("fixture", ["--text", "hello"], undefined, () => new Response(`broken\n${TXID}`, { status: 500 }));
    expect(t.code).toBe(1);
    expect(t.lines).toHaveLength(2);
    expectSimulated(t.lines);
  });

  it("says so when a simulated payment meets a live API", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    let done = false;
    const run = cli("fixture", ["--text", "hello"], () => json(challenge(), 402)).finally(() => (done = true));
    while (!done) await vi.advanceTimersByTimeAsync(1000);
    const t = await run;
    expect(t.code).toBe(1);
    expect(t.lines.at(-1)).toContain("To pay it for real, set CHAIN_SOURCE=zecd");
    expectSimulated(t.lines);
  });

  it("never simulates with CHAIN_SOURCE=zecd: without the agent credentials it stops before the request", async () => {
    const t = await cli("zecd", ["--text", "hello"]);
    expect(t.code).toBe(1);
    expect(t.lines.join("\n")).toContain("needs ZECD_AGENT_RPC_USER and ZECD_AGENT_RPC_PASSWORD");
    expect(t.lines.join("\n")).not.toContain("simulated");
    expect(t.urls).toEqual([]);
    expect(t.strayRequests).toBe(0);
  });
});

import { getEventListeners } from "node:events";
import { describe, expect, it } from "vitest";
import { zecdSpendClient } from "@/features/agent";
import { ChainUnavailableError } from "@/lib/zcash";
import { json, served, setup, tick, TXID } from "./helpers/mcp";

describe("pay_and_fetch", () => {
  it("refuses the same request while the first one runs", async () => {
    const t = setup();
    t.wallet.send.mockImplementation(async () => (await tick(), { txid: TXID }));
    const [first, second] = await Promise.all([t.run(), t.run()]);
    expect(first.isError).toBe(false);
    expect(second.data.error).toContain("still running");
    expect(t.wallet.send).toHaveBeenCalledOnce();
  });

  it("does not pay when cancelled while waiting for notes", async () => {
    const t = setup();
    const stop = new AbortController();
    t.wallet.waitForNotes.mockImplementation(() => new Promise(() => {}));
    const run = t.run({}, stop.signal);
    await tick();
    stop.abort();
    expect((await run).data).toMatchObject({ error: "the request was cancelled. Nothing was paid.", session_left_zat: 1_000_000 });
    expect(t.wallet.send).not.toHaveBeenCalled();
  });

  it("does not pay when cancelled at the moment the notes are ready", async () => {
    const t = setup();
    const stop = new AbortController();
    t.wallet.waitForNotes.mockImplementation(async () => stop.abort());
    expect((await t.run({}, stop.signal)).data.error).toContain("Nothing was paid.");
    expect(t.wallet.send).not.toHaveBeenCalled();
  });

  it.each([
    ["waits for notes", "listunspent"],
    ["asks for its own address", "getnewaddress"],
  ])("sends nothing when cancelled while the real client, inside send, %s", async (_name, cancelAt) => {
    const stop = new AbortController();
    const methods: string[] = [];
    let polls = 0;
    const rpc = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      const { method } = JSON.parse(String(init?.body));
      methods.push(method);
      const answer = (result: unknown) => json({ result, error: null });
      if (method === "getnewaddress") return cancelAt === method && stop.abort(), answer("utest1own");
      if (method === "listtransactions") return answer([]);
      if (method !== "listunspent") return answer("opid-1");
      polls++;
      if (cancelAt === method && polls === 3) stop.abort();
      // ready for waitForNotes, gone for two polls inside send, then back
      const waiting = cancelAt === method && (polls === 2 || polls === 3);
      return answer([{ txid: "a", amount: 0.01, confirmations: waiting ? 1 : 10, pool: "ironwood" }]);
    }) as typeof fetch;
    const cfg = { rpcUrl: "http://zecd", healthUrl: "", wallet: "payer", user: "u", password: "p" };
    const t = setup({ wallet: zecdSpendClient(cfg, { pollMs: 1, timeoutMs: 500, fetch: rpc }) });
    const { data } = await t.run({}, stop.signal);
    await tick(20);
    expect(polls).toBe(cancelAt === "listunspent" ? 3 : 2);
    expect(data).toMatchObject({ error: "the request was cancelled. Nothing was paid.", session_left_zat: 1_000_000 });
    expect(methods).not.toContain("z_sendmany");
    expect(t.log.at(-1)).toContain("nothing was paid");
  });

  it("keeps the answer for a retry when cancelled as it arrives", async () => {
    const stop = new AbortController();
    const t = setup({}, (id) => (stop.abort(), served(id)));
    await t.run({}, stop.signal);
    expect((await t.run()).data).toMatchObject({ payment: "no new payment, this call was paid before", txid: TXID });
    expect(t.wallet.send).toHaveBeenCalledOnce();
  });

  it("keeps the answer for a retry when cancelled while paying", async () => {
    const t = setup();
    const stop = new AbortController();
    t.wallet.send.mockImplementation(async () => (stop.abort(), { txid: TXID }));
    expect((await t.run({}, stop.signal)).data.txid).toBe(TXID);
    expect((await t.run()).data).toMatchObject({ payment: "no new payment, this call was paid before", txid: TXID });
    expect(t.wallet.send).toHaveBeenCalledOnce();
  });

  it("leaves no listener on a signal that outlives the calls", async () => {
    const t = setup();
    const { signal } = new AbortController();
    await t.run({ body: { text: "a" } }, signal);
    t.wallet.waitForNotes.mockRejectedValueOnce(new ChainUnavailableError("down"));
    await t.run({ body: { text: "b" } }, signal);
    expect(t.wallet.send).toHaveBeenCalledOnce();
    expect(getEventListeners(signal, "abort")).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import recorded from "../../fixtures/chain/zecd-listtransactions-entry.json";
import { ChainRpcError, ChainUnavailableError } from "@/lib/zcash";
import { toIncoming, zecdClient } from "@/lib/zcash/zecd-client";

// recorded: a real testnet receive entry from spike 1 (19 Dec 2026, block 4760561)
const cfg = { rpcUrl: "http://zecd", healthUrl: "http://health", wallet: "watch", user: "u", password: "p" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function fakeFetch(handler: (url: string, body: { method?: string } | null) => Response): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    return handler(String(input), body);
  }) as typeof fetch;
}

describe("toIncoming", () => {
  it("maps a recorded receive entry to integer zatoshi and its memo", () => {
    expect(toIncoming(recorded)).toEqual({
      txid: recorded.txid,
      address: recorded.address,
      amountZat: 100_000,
      memo: "spike-1 hello from notary",
      height: 4760561,
      confirmations: 13,
      seenAt: recorded.timereceived,
      minedAt: recorded.blocktime,
    });
  });
  it("keeps mempool payments with a null height and skips send entries", () => {
    const mempool = { ...recorded, confirmations: 0, blockheight: undefined };
    expect(toIncoming(mempool)).toMatchObject({ height: null, minedAt: null });
    expect(toIncoming({ ...recorded, category: "send", amount: -0.001 })).toBeNull();
  });
  it("drops a transaction that expired unmined, which zecd lists with -1 confirmations", () => {
    expect(toIncoming({ ...recorded, confirmations: -1, blockheight: undefined })).toBeNull();
  });
  it("counts the orchard and ironwood pools and ignores transparent entries", () => {
    expect(toIncoming({ ...recorded, pool: "orchard" })?.amountZat).toBe(100_000);
    expect(toIncoming({ ...recorded, pool: "transparent" })).toBeNull();
  });
  it("uses the current time when zecd reports 0 after a restart", () => {
    const before = Math.floor(Date.now() / 1000);
    const restarted = { ...recorded, confirmations: 0, blockheight: undefined, time: 0, timereceived: 0 };
    expect(toIncoming(restarted)?.seenAt).toBeGreaterThanOrEqual(before);
  });
  it("falls back to the hex memo and handles 0E-8 amounts", () => {
    const noStr = { ...recorded, memoStr: undefined };
    expect(toIncoming(noStr)?.memo).toBe("spike-1 hello from notary");
    expect(toIncoming({ ...recorded, amount: 0 })?.amountZat).toBe(0);
  });
});

describe("newAddress", () => {
  // recorded: z_getaddressforaccount and validateaddress from the testnet daemon, 19 Dec 2026
  const address =
    "utest1dekf92euggan7uhnf96dz7d2h853qt5wg0dn3ndyur9jm0uggpkedqe7cp4ucvy3mvmszkenne3ceh0nzwr4cf68g7l0n377tvhapht6";
  const wallet = (receivers: string[], network: "test" | "main" = "test") => {
    const sent: unknown[] = [];
    const client = zecdClient(cfg, network, fakeFetch((_, body) => {
      sent.push(body);
      const result = body?.method === "validateaddress"
        ? { address, isvalid: true, isvalid_orchard: true, receiver_types: receivers, scriptPubKey: "" }
        : { account: 0, address, diversifier_index: 4615017605, receiver_types: ["orchard"] };
      return json({ result, error: null, id: "x" });
    }));
    return { client, sent };
  };
  it("asks for an Orchard receiver only and checks the decoded address", async () => {
    const { client, sent } = wallet(["orchard"]);
    expect(await client.newAddress()).toBe(address);
    expect(sent).toMatchObject([
      { method: "z_getaddressforaccount", params: [0, ["orchard"]] },
      { method: "validateaddress", params: [address] },
    ]);
  });
  it.each([
    { receivers: ["transparent", "orchard"] },
    { receivers: ["sapling", "orchard"] },
    { receivers: ["sapling"] },
    { receivers: [] },
  ])("rejects an address with receivers $receivers", async ({ receivers }) => {
    await expect(wallet(receivers).client.newAddress()).rejects.toBeInstanceOf(ChainUnavailableError);
  });
  it.each([
    { name: "an RPC error", reply: { result: null, error: { code: -28, message: "warming up" } } },
    { name: "an unknown shape", reply: { result: { addr: "x" }, error: null } },
  ])("reports $name as chain unavailable", async ({ reply }) => {
    const client = zecdClient(cfg, "test", fakeFetch(() => json({ ...reply, id: "x" })));
    await expect(client.newAddress()).rejects.toBeInstanceOf(ChainUnavailableError);
  });
  it("rejects an address of the other network", async () => {
    await expect(wallet(["orchard"], "main").client.newAddress()).rejects.toBeInstanceOf(ChainUnavailableError);
  });
});

describe("zecdClient", () => {
  it("lists only incoming payments from listtransactions", async () => {
    const send = { ...recorded, category: "send", amount: -0.001 };
    const client = zecdClient(cfg, "test", fakeFetch((url, body) => {
      expect(url).toBe("http://zecd/wallet/watch");
      expect(body?.method).toBe("listtransactions");
      return json({ result: [recorded, send], error: null, id: "x" });
    }));
    const txs = await client.listIncoming();
    expect(txs).toHaveLength(1);
    expect(await client.getIncoming(recorded.txid)).toMatchObject({ amountZat: 100_000 });
    expect(await client.listIncoming({ sinceHeight: 4760562 })).toHaveLength(0);
  });
  it("reads tip height and readiness from /readyz, also while it answers 503", async () => {
    const syncing = { ready: false, reason: "syncing", wallets: { watch: { ready: false, chain_tip: 4760868 } } };
    const client = zecdClient(cfg, "test", fakeFetch(() => json(syncing, 503)));
    expect(await client.status()).toEqual({ network: "test", source: "zecd", tipHeight: 4760868, ready: false });
  });
  it("waits while zecd reads a new block, but not for a real sync and not forever", async () => {
    const answer = (ready: boolean, reason?: string) => json({ ready, reason, wallets: { watch: { chain_tip: 5 } } }, ready ? 200 : 503);
    const run = async (answers: Response[]) => {
      let asked = 0;
      const fetchImpl = fakeFetch(() => answers[Math.min(asked++, answers.length - 1)].clone());
      const { ready } = await zecdClient(cfg, "test", fetchImpl, { totalMs: 40, pollMs: 1 }).status();
      return { ready, asked };
    };
    expect(await run([answer(false, "enhancing"), answer(false, "enhancing"), answer(true)])).toEqual({ ready: true, asked: 3 });
    expect(await run([answer(false, "syncing"), answer(true)])).toEqual({ ready: false, asked: 1 });
    expect((await run([answer(false, "enhancing")])).ready).toBe(false);
  });
  it("does not outlast the wait when zecd stops answering in the middle of it", async () => {
    const enhancing = { ready: false, reason: "enhancing", wallets: { watch: { chain_tip: 5 } } };
    let asked = 0;
    const hanging = ((_url: string, init: RequestInit) =>
      asked++ === 0
        ? Promise.resolve(json(enhancing, 503))
        : new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new Error("late"))))) as typeof fetch;
    const startedAt = Date.now();
    await expect(zecdClient(cfg, "test", hanging, { totalMs: 60, pollMs: 1 }).status()).rejects.toBeInstanceOf(ChainUnavailableError);
    expect(Date.now() - startedAt).toBeLessThan(2_000);
  });
  it("is ready when its own wallet is, whatever the other wallets do", async () => {
    const wallets = { watch: { ready: true, chain_tip: 5 }, agent: { ready: false, chain_tip: 5 } };
    const client = zecdClient(cfg, "test", fakeFetch(() => json({ ready: false, wallets }, 503)));
    expect((await client.status()).ready).toBe(true);
  });
  it("turns transport and auth failures into ChainUnavailableError", async () => {
    const down = zecdClient(cfg, "test", (async () => { throw new TypeError("fetch failed"); }) as typeof fetch);
    await expect(down.newAddress()).rejects.toBeInstanceOf(ChainUnavailableError);
    const denied = zecdClient(cfg, "test", fakeFetch(() => new Response("", { status: 401 })));
    await expect(denied.newAddress()).rejects.toBeInstanceOf(ChainUnavailableError);
    const noWallet = zecdClient(cfg, "test", fakeFetch(() => json({ ready: true, wallets: {} })));
    await expect(noWallet.status()).rejects.toBeInstanceOf(ChainUnavailableError);
  });
  it("surfaces JSON-RPC errors with their code", async () => {
    const client = zecdClient(cfg, "test", fakeFetch(() =>
      json({ result: null, error: { code: -18, message: "Requested wallet does not exist" }, id: "x" }),
    ));
    await expect(client.listIncoming()).rejects.toEqual(new ChainRpcError(-18, "Requested wallet does not exist"));
  });
});

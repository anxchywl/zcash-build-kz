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
    });
  });
  it("keeps mempool payments with a null height and skips send entries", () => {
    const mempool = { ...recorded, confirmations: 0, blockheight: undefined };
    expect(toIncoming(mempool)?.height).toBeNull();
    expect(toIncoming({ ...recorded, category: "send", amount: -0.001 })).toBeNull();
  });
  it("falls back to the hex memo and handles 0E-8 amounts", () => {
    const noStr = { ...recorded, memoStr: undefined };
    expect(toIncoming(noStr)?.memo).toBe("spike-1 hello from notary");
    expect(toIncoming({ ...recorded, amount: 0 })?.amountZat).toBe(0);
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
    await expect(client.newAddress()).rejects.toEqual(new ChainRpcError(-18, "Requested wallet does not exist"));
  });
});

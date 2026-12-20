import { z } from "zod";
import type { ZecdConfig } from "../env";
import { checkAddress } from "./address";
import type { ChainClient } from "./chain";
import { ChainRpcError, ChainUnavailableError } from "./errors";
import { memoFromHex } from "./memo";
import type { IncomingTx, Network } from "./types";
import { parseZec } from "./zatoshi";

// zecd 0.11.0-rc1 over Bitcoin-style JSON-RPC at /wallet/<name>, plus its /readyz health JSON.
// Shapes checked against a live testnet daemon on 19 Dec 2026 (spike 1 and the moderator's probe).
const TIMEOUT_MS = 10_000;
// After every new block zecd reads its transactions for 5 to 8 seconds and is not ready meanwhile.
// Waiting that out is better than an error about once a minute. A real sync takes longer and still fails.
// The pages give up after 10 seconds, so the wait ends before that.
const BLOCK_WAIT = { totalMs: 9_000, pollMs: 1_000 };
// listtransactions sets no maximum of its own. A small count would hide an older payment behind
// newer ones, and a hidden payment looks like one that never arrived.
const LIST_COUNT = 1_000_000;
// "ironwood" (NU6.3) is zecd's name for Orchard V3 notes. They arrive at ordinary Orchard addresses, so it
// counts as a shielded pool next to Orchard: github.com/zecrocks/zecd/blob/v0.11.0-rc1/src/pools.rs#L13-L23
const SHIELDED_POOLS = ["orchard", "ironwood"];

const ReadyzSchema = z.object({
  ready: z.boolean(),
  reason: z.string().optional(),
  wallets: z.record(z.string(), z.object({ ready: z.boolean().optional(), chain_tip: z.number().int() })),
});

const RpcReplySchema = z.object({
  result: z.unknown(),
  error: z.object({ code: z.number(), message: z.string() }).nullable(),
});

// One entry per output; a payment to ourselves also produces a "send" entry, which we skip.
const ListEntrySchema = z.object({
  txid: z.string(),
  category: z.string(),
  address: z.string().optional(),
  pool: z.string(),
  amount: z.number(),
  confirmations: z.number().int(),
  blockheight: z.number().int().optional(),
  blocktime: z.number().int().optional(),
  memo: z.string().optional(),
  memoStr: z.string().optional(),
  time: z.number().int(),
  timereceived: z.number().int().optional(),
});
type ListEntry = z.infer<typeof ListEntrySchema>;

const NewAddressSchema = z.object({ address: z.string().min(1) });
const ValidatedAddressSchema = z.object({ isvalid: z.literal(true), receiver_types: z.array(z.string()) });

export function toIncoming(entry: ListEntry): IncomingTx | null {
  if (entry.category !== "receive" || !entry.address || !SHIELDED_POOLS.includes(entry.pool)) return null;
  // zecd keeps listing a transaction that expired unmined, with -1 confirmations: it never paid us
  if (entry.confirmations < 0) return null;
  const memo = entry.memoStr ?? (entry.memo ? memoFromHex(entry.memo) : null);
  return {
    txid: entry.txid,
    address: entry.address,
    // zecd prints amounts with 8 decimals (zero as 0E-8); go through a fixed string, never float math
    amountZat: parseZec(Math.abs(entry.amount).toFixed(8)),
    memo,
    height: entry.confirmations > 0 && entry.blockheight ? entry.blockheight : null,
    confirmations: entry.confirmations,
    // after a restart zecd no longer knows when it saw a mempool payment and reports 0
    seenAt: entry.timereceived || entry.time || Math.floor(Date.now() / 1000),
    minedAt: (entry.confirmations > 0 && entry.blocktime) || null,
  };
}

export function zecdClient(cfg: ZecdConfig, network: Network, fetchImpl: typeof fetch = fetch, wait = BLOCK_WAIT): ChainClient {
  const auth = "Basic " + Buffer.from(`${cfg.user}:${cfg.password}`).toString("base64");

  async function request(url: string, init?: RequestInit, timeoutMs = TIMEOUT_MS): Promise<Response> {
    try {
      return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    } catch {
      throw new ChainUnavailableError("zecd is not reachable");
    }
  }

  async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
    const res = await request(`${cfg.rpcUrl}/wallet/${cfg.wallet}`, {
      method: "POST",
      headers: { "content-type": "text/plain", authorization: auth },
      body: JSON.stringify({ jsonrpc: "1.0", id: method, method, params }),
    });
    if (res.status === 401 || res.status === 403) throw new ChainUnavailableError("zecd rejected the RPC credentials");
    const reply = RpcReplySchema.safeParse(await res.json().catch(() => null));
    if (!reply.success) throw new ChainUnavailableError(`zecd answered ${res.status} without JSON-RPC`);
    if (reply.data.error) throw new ChainRpcError(reply.data.error.code, reply.data.error.message);
    return reply.data.result;
  }

  async function listIncoming(opts: { address?: string; sinceHeight?: number } = {}): Promise<IncomingTx[]> {
    const raw = z.array(ListEntrySchema).parse(await rpc("listtransactions", ["*", LIST_COUNT]));
    return raw
      .map(toIncoming)
      .filter((tx): tx is IncomingTx => tx !== null)
      .filter((tx) => opts.address === undefined || tx.address === opts.address)
      .filter((tx) => opts.sinceHeight === undefined || tx.height === null || tx.height >= opts.sinceHeight);
  }

  async function orchardAddress(): Promise<string> {
    const { address } = NewAddressSchema.parse(await rpc("z_getaddressforaccount", [0, ["orchard"]]));
    // that reply only repeats the receivers we asked for; validateaddress decodes the address
    const decoded = ValidatedAddressSchema.safeParse(await rpc("validateaddress", [address]));
    const orchardOnly = decoded.success && decoded.data.receiver_types.join() === "orchard";
    if (!orchardOnly || !checkAddress(address, network).ok) {
      throw new ChainUnavailableError(`zecd returned an address that is not Orchard-only on ${network}`);
    }
    return address;
  }

  async function readHealth(timeoutMs?: number) {
    // /readyz answers 503 with the same JSON while syncing, so read the body either way
    const res = await request(`${cfg.healthUrl}/readyz`, undefined, timeoutMs);
    const health = ReadyzSchema.safeParse(await res.json().catch(() => null));
    if (!health.success) throw new ChainUnavailableError(`zecd health answered ${res.status} without JSON`);
    const wallet = health.data.wallets[cfg.wallet];
    if (!wallet) throw new ChainUnavailableError(`zecd has no wallet named ${cfg.wallet}`);
    // the top-level flag covers every wallet in the daemon; only this one matters here
    return { tipHeight: wallet.chain_tip, ready: wallet.ready ?? health.data.ready, reason: health.data.reason };
  }

  return {
    source: "zecd",
    async status() {
      const deadline = Date.now() + wait.totalMs;
      let health = await readHealth();
      while (!health.ready && health.reason === "enhancing" && Date.now() + wait.pollMs < deadline) {
        await new Promise((resolve) => setTimeout(resolve, wait.pollMs));
        health = await readHealth(Math.max(1, deadline - Date.now()));
      }
      return { network, source: "zecd", tipHeight: health.tipHeight, ready: health.ready };
    },
    async newAddress() {
      try {
        return await orchardAddress();
      } catch (err) {
        // an RPC error or an unknown shape means no address right now, which callers answer with 503
        if (err instanceof ChainUnavailableError) throw err;
        throw new ChainUnavailableError("zecd could not create an address", { cause: err });
      }
    },
    listIncoming,
    async getIncoming(txid) {
      return (await listIncoming()).find((tx) => tx.txid === txid) ?? null;
    },
  };
}

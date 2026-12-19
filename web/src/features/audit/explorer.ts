import { z } from "zod";
import type { Network } from "@/lib/zcash";

// Level 1 asks a public block explorer: plain HTTPS, no key, one host per network. We rely on its
// answer; a judge can look the same txid up in any other explorer.
const EXPLORERS: Record<Network, { host: string; network: string }> = {
  test: { host: "api.testnet.zecblock.com", network: "testnet" },
  main: { host: "api.zecblock.com", network: "mainnet" },
};
const TIMEOUT_MS = 15_000;

export const explorerHost = (network: Network): string => EXPLORERS[network].host;

/** What is public about a transaction's inputs and outputs. */
export type TxParts = { transparentInputs: number; transparentOutputs: number; shieldedActions: number; pools: number };

export type TxLookup =
  | { state: "mined"; height: number; confirmations: number; parts: TxParts | null }
  | { state: "not-mined"; reason: string }
  | { state: "unknown"; reason: string };

const MetaSchema = z.object({ network: z.string() });
const TxReplySchema = z.object({
  data: z.object({
    txid: z.string(),
    blockHeight: z.union([z.number(), z.string().regex(/^-?\d+$/)]).nullable(),
    confirmations: z.number().int().nullable(),
    isCanonical: z.boolean(),
    status: z.string(),
  }),
  meta: MetaSchema,
});
const Count = z.number().int().nonnegative();
// read apart from the reply above: without these fields the height can still be checked
const PartsSchema = z.object({
  data: z.object({
    inputCount: Count,
    outputCount: Count,
    orchardActions: Count,
    ironwoodActions: Count,
    saplingSpendCount: Count,
    saplingOutputCount: Count,
    hasSprout: z.literal(false),
    // newly mined coins come from no shielded payer
    isCoinbase: z.literal(false),
  }),
});
const MempoolReplySchema = z.object({ data: z.object({ inMempool: z.literal(true) }), meta: MetaSchema });
const NotFoundSchema = z.object({ status: z.literal(404), detail: z.literal("Transaction not found") });

const unknown = (reason: string): TxLookup => ({ state: "unknown", reason });
const notMined = (reason: string): TxLookup => ({ state: "not-mined", reason });

type Reply = { status: number; body: unknown } | { down: string };

async function get(url: string, fetchImpl: typeof fetch): Promise<Reply> {
  try {
    const res = await fetchImpl(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      // stays null: no schema here accepts it
    }
    return { status: res.status, body };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return { down: timedOut ? `the explorer did not answer in ${TIMEOUT_MS / 1000} s` : "the explorer is not reachable" };
  }
}

function readParts(body: unknown): TxParts | null {
  const parsed = PartsSchema.safeParse(body);
  if (!parsed.success) return null;
  const { inputCount, outputCount, orchardActions, ironwoodActions, saplingSpendCount, saplingOutputCount } = parsed.data.data;
  return {
    transparentInputs: inputCount,
    transparentOutputs: outputCount,
    shieldedActions: orchardActions + ironwoodActions + saplingSpendCount + saplingOutputCount,
    pools: [orchardActions, ironwoodActions, saplingSpendCount + saplingOutputCount].filter((n) => n > 0).length,
  };
}

export function describeParts(parts: TxParts | null): string {
  if (!parts) return "the explorer does not say whether it is shielded";
  const { transparentInputs, transparentOutputs, shieldedActions, pools } = parts;
  const counts = `${transparentInputs} transparent inputs, ${transparentOutputs} transparent outputs, ${shieldedActions} shielded actions`;
  const crossing = pools > 1 ? ", and it uses two shielded pools, which can show an amount" : "";
  return `${isFullyShielded(parts) ? "fully shielded" : "NOT fully shielded"}: ${counts}${crossing}`;
}

export const isFullyShielded = (parts: TxParts | null): boolean =>
  parts !== null && parts.transparentInputs + parts.transparentOutputs === 0 && parts.pools === 1;

/** Where a transaction is now, according to the explorer. Anything unclear is "unknown". */
export async function lookupTx(network: Network, txid: string, fetchImpl: typeof fetch = fetch): Promise<TxLookup> {
  const explorer = EXPLORERS[network];
  const reply = await get(`https://${explorer.host}/v1/transactions/${txid}`, fetchImpl);
  if ("down" in reply) return unknown(reply.down);
  if (reply.status === 429) return unknown("the explorer is rate limiting us, try again in a minute");
  if (reply.status === 404) {
    // the API also answers 404 for a route it no longer has, which says nothing about the txid
    if (!NotFoundSchema.safeParse(reply.body).success) return unknown("the explorer no longer answers this request");
    const mempool = await get(`https://${explorer.host}/v1/mempool/${txid}`, fetchImpl);
    const pending = "down" in mempool ? null : MempoolReplySchema.safeParse(mempool.body);
    return pending?.success && pending.data.meta.network === explorer.network
      ? notMined("still in the mempool, not mined yet")
      : notMined(`no such transaction in a ${explorer.network} block`);
  }
  if (reply.status !== 200) return unknown(`the explorer answered HTTP ${reply.status}`);

  const parsed = TxReplySchema.safeParse(reply.body);
  if (!parsed.success) return unknown("the explorer sent an answer we cannot read");
  const { data, meta } = parsed.data;
  if (meta.network !== explorer.network) return unknown("the explorer answered for another network");
  if (data.txid !== txid) return unknown("the explorer answered with a different transaction");
  if (!data.isCanonical) return notMined("its block was reorganised out of the best chain");
  const height = data.blockHeight === null ? 0 : Number(data.blockHeight);
  const confirmations = data.confirmations ?? 0;
  // chain servers report mempool and fork transactions with height 0 or -1
  if (!Number.isSafeInteger(height) || height <= 0 || confirmations < 1) return notMined("not mined in the best chain");
  if (data.status !== "confirmed") return unknown("the explorer does not call it confirmed");
  return { state: "mined", height, confirmations, parts: readParts(reply.body) };
}

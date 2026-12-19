import { z } from "zod";
import { ChainUnavailableError, type ChainClient, type IncomingTx, type Network } from "@/lib/zcash";
import { callMemo, type EvidenceEntry } from "./schema";

// Level 1 asks a public block explorer: plain HTTPS, no key, one host per network. We rely on its
// answer; a judge can look the same txid up in any other explorer.
const EXPLORERS: Record<Network, { host: string; network: string }> = {
  test: { host: "api.testnet.zecblock.com", network: "testnet" },
  main: { host: "api.zecblock.com", network: "mainnet" },
};
const TIMEOUT_MS = 15_000;

export const explorerHost = (network: Network): string => EXPLORERS[network].host;

/** "unchecked" means the answer is unknown and counts as a failure. "skipped" means this check does
 *  not apply here, "partial" that only part of it could be done; the detail says what was left out. */
export type CheckResult = { status: "pass" | "partial" | "fail" | "unchecked" | "skipped"; detail: string };

export type TxLookup =
  | { state: "mined"; height: number; confirmations: number }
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
  return { state: "mined", height, confirmations };
}

/** Level 1: the txid exists and is mined at the stated height. Says nothing about the amount. */
export async function checkMined(entry: EvidenceEntry, fetchImpl: typeof fetch = fetch): Promise<CheckResult> {
  const tx = await lookupTx(entry.network, entry.txid, fetchImpl);
  if (tx.state === "unknown") return { status: "unchecked", detail: tx.reason };
  if (tx.state === "not-mined") return { status: "fail", detail: tx.reason };
  if (tx.height !== entry.height) {
    return { status: "fail", detail: `mined at height ${tx.height}, the evidence says ${entry.height}` };
  }
  return { status: "pass", detail: `mined at this height, confirmations ${tx.confirmations}` };
}

/** What one transaction paid to one address. `memo` is ours when an output carries it and none names
 *  another call, null when no output has a memo at all, else "other". */
type Paid = { amountZat: number; height: number | null; memo: string | null };
const OTHER_MEMO = "other";

const fail = (detail: string): CheckResult => ({ status: "fail", detail });

async function readPaid(entry: EvidenceEntry, chain: ChainClient, address?: string): Promise<Paid[] | CheckResult> {
  const unchecked = (detail: string): CheckResult => ({ status: "unchecked", detail });
  if (chain.source !== "zecd") return unchecked("the wallet serves fixture data, not the chain");
  let outputs: IncomingTx[];
  try {
    const status = await chain.status();
    if (status.network !== entry.network) return unchecked("the wallet is on another network");
    if (!status.ready) return unchecked("the wallet is still syncing");
    // getIncoming returns one output only, and a transaction can hold several
    outputs = (await chain.listIncoming({ address })).filter((tx) => tx.txid === entry.txid);
  } catch (err) {
    const reason = err instanceof ChainUnavailableError ? `: ${err.message}` : "";
    return unchecked(`the wallet cannot be read${reason}`);
  }
  if (outputs.length === 0) return fail("the wallet sees no payment in this transaction");
  // each call has its own address, so the outputs to one address add up to what one call was paid
  return [...new Set(outputs.map((tx) => tx.address))].map((to) => {
    const own = outputs.filter((tx) => tx.address === to);
    const memos = own.flatMap((tx) => tx.memo || []);
    const ours = callMemo(entry.callId);
    // otherwise two calls could both claim the sum paid to this address
    const namesAnother = memos.some((memo) => memo !== ours && memo.startsWith(callMemo("")));
    return {
      amountZat: own.reduce((sum, tx) => sum + tx.amountZat, 0),
      height: own[0].height,
      memo: memos.length === 0 ? null : memos.includes(ours) && !namesAnother ? ours : OTHER_MEMO,
    };
  });
}

function comparePaid(entry: EvidenceEntry, paid: Paid[]): CheckResult {
  const sameMemo = paid.filter(({ memo }) => memo === entry.memo);
  if (sameMemo.length === 0) {
    return fail(entry.memo === null ? "the payment carries a memo, the evidence says none" : `no output carries the memo ${entry.memo}`);
  }
  // without a memo only the amount tells two payments of one transaction apart
  const { amountZat, height } = sameMemo.find((one) => one.amountZat === entry.amountZat) ?? sameMemo[0];
  if (height === null) return fail("the wallet still has it unmined");
  if (height !== entry.height) return fail(`the wallet has it at height ${height}, the evidence says ${entry.height}`);
  if (amountZat !== entry.amountZat) return fail(`paid ${amountZat} zat, the evidence says ${entry.amountZat} zat`);
  const memo = entry.memo === null ? "matches, no memo on chain" : `and memo ${entry.memo} match`;
  return { status: "pass", detail: `amount ${amountZat} zat ${memo}` };
}

/**
 * For the export: checks height and amount at the call's own address and returns the entry with the
 * memo that is really on chain, which is null when the payer's wallet sent none.
 */
export async function provePaid(
  entry: EvidenceEntry,
  chain: ChainClient,
  address: string,
): Promise<{ entry: EvidenceEntry; result: CheckResult }> {
  const paid = await readPaid(entry, chain, address);
  if (!Array.isArray(paid)) return { entry, result: paid };
  if (paid[0].memo === OTHER_MEMO) return { entry, result: fail("the payment carries a different memo") };
  const proven = { ...entry, memo: paid[0].memo };
  return { entry: proven, result: comparePaid(proven, paid) };
}

/** Level 2: our own testnet viewing key sees this amount and memo in the transaction. Without a memo
 *  nothing on chain names the call, so a matching amount is only a partial result. */
export async function checkDecrypted(entry: EvidenceEntry, chain: ChainClient): Promise<CheckResult> {
  if (entry.network !== "test") return { status: "skipped", detail: "the audit wallet is testnet only" };
  if (entry.kind !== "call") {
    return { status: "skipped", detail: "a top-up leaves our wallet, the audit reads incoming payments" };
  }
  const paid = await readPaid(entry, chain);
  if (!Array.isArray(paid)) return paid;
  const result = comparePaid(entry, paid);
  if (result.status !== "pass" || entry.memo !== null) return result;
  return { status: "partial", detail: `${result.detail}, its link to call ${entry.callId} was NOT checked` };
}

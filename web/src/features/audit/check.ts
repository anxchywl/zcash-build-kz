import { ChainUnavailableError, type ChainClient, type IncomingTx } from "@/lib/zcash";
import { describeParts, isFullyShielded, lookupTx } from "./explorer";
import { callMemo, type EvidenceEntry } from "./schema";

/** "unchecked" means the answer is unknown and counts as a failure. "skipped" means this check does
 *  not apply here, "partial" that only part of it could be done; the detail says what was left out. */
export type CheckResult = { status: "pass" | "partial" | "fail" | "unchecked" | "skipped"; detail: string };
export type MinedResult = CheckResult & { shielded?: boolean };

/** Level 1: the txid is mined at the stated height. Also reports, without judging it, whether the
 *  transaction has any transparent part. Says nothing about the amount. */
export async function checkMined(entry: EvidenceEntry, fetchImpl: typeof fetch = fetch): Promise<MinedResult> {
  const tx = await lookupTx(entry.network, entry.txid, fetchImpl);
  if (tx.state === "unknown") return { status: "unchecked", detail: tx.reason };
  if (tx.state === "not-mined") return { status: "fail", detail: tx.reason };
  if (tx.height !== entry.height) {
    return { status: "fail", detail: `mined at height ${tx.height}, the evidence says ${entry.height}` };
  }
  const detail = `mined at this height, confirmations ${tx.confirmations}, ${describeParts(tx.parts)}`;
  return { status: "pass", detail, shielded: isFullyShielded(tx.parts) };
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

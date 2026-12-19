import type { IncomingTx } from "@/lib/zcash";
import type { Call, Payment, PaymentStatus } from "./schema";

// Each call has a fresh address, so a payment far older than the call cannot be for it (the fixture
// client repeats addresses). The margin covers block times that run behind the clock.
const CLOCK_MARGIN_SECONDS = 2 * 60 * 60;

type PaidTx = Pick<IncomingTx, "txid" | "amountZat" | "height" | "confirmations" | "seenAt" | "minedAt">;

/** One entry per transaction: outputs of the same transaction to this call are added up. */
function paymentsTo(call: Call, txs: IncomingTx[]): PaidTx[] {
  const byTxid = new Map<string, PaidTx>();
  for (const tx of txs) {
    if (tx.address !== call.address || tx.amountZat === 0) continue;
    if (tx.seenAt < call.createdAt - CLOCK_MARGIN_SECONDS) continue;
    const { txid, height, confirmations, seenAt, minedAt } = tx;
    const amountZat = (byTxid.get(txid)?.amountZat ?? 0) + tx.amountZat;
    byTxid.set(txid, { txid, amountZat, height, confirmations, seenAt, minedAt });
  }
  return [...byTxid.values()];
}

/** Known transactions keep their place, so the first txid is always the first payment. */
function inArrivalOrder(paid: PaidTx[], known: string[]): PaidTx[] {
  const place = (tx: PaidTx) => (known.includes(tx.txid) ? known.indexOf(tx.txid) : known.length);
  return paid.sort((a, b) => place(a) - place(b) || a.seenAt - b.seenAt || a.txid.localeCompare(b.txid));
}

const total = (paid: PaidTx[]) => paid.reduce((sum, tx) => sum + tx.amountZat, 0);

/** The block in which the mined payments reached the price, or null while they have not. */
function paidAtHeight(paid: PaidTx[], amountZat: number): number | null {
  const heights = paid.flatMap((tx) => tx.height ?? []).sort((a, b) => a - b);
  const minedBy = (height: number) => paid.filter((tx) => tx.height !== null && tx.height <= height);
  return heights.find((height) => total(minedBy(height)) >= amountZat) ?? null;
}

/**
 * The payment state of a call from everything the wallet lists now. Only transactions deep enough
 * count towards `confirmed`; enough money that is not deep enough yet is `seen`.
 */
export function applyIncoming(call: Call, txs: IncomingTx[], nowSeconds: number): Payment {
  const before = call.payment;
  const paid = inArrivalOrder(paymentsTo(call, txs), before.txids);
  if (paid.length === 0) {
    const status = nowSeconds > call.expiresAt ? "expired" : "requested";
    return { status, paidZat: 0, txids: [], seenAt: null, confirmedAt: null, height: null, late: false };
  }

  const paidZat = total(paid);
  const depth = Math.max(1, call.minConfirmations);
  const deepEnough = paid.filter((tx) => tx.height !== null && tx.confirmations >= depth);
  let status: PaymentStatus = "underpaid";
  if (total(deepEnough) >= call.amountZat) status = "confirmed";
  else if (paidZat >= call.amountZat) status = "seen";

  // zecd replaces the arrival time with the block time once a payment is mined, so keep our first one
  const known = before.txids[0] === paid[0].txid ? before.seenAt : null;
  const seenAt = known ?? Math.min(Math.max(paid[0].seenAt, call.createdAt), nowSeconds);
  const height = paidAtHeight(paid, call.amountZat);
  // one confirmation is the block itself, so its time holds however late we look. Deeper calls only
  // have the moment we noticed.
  const minedAt = depth === 1 ? paid.find((tx) => tx.height === height)?.minedAt : null;
  const confirmedAt = minedAt ? Math.min(Math.max(minedAt, seenAt), nowSeconds) : (before.confirmedAt ?? nowSeconds);
  return {
    status,
    paidZat,
    txids: paid.map((tx) => tx.txid),
    seenAt,
    confirmedAt: status === "confirmed" ? confirmedAt : null,
    height,
    late: seenAt > call.expiresAt,
  };
}

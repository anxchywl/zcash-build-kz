import { isDeepStrictEqual } from "node:util";
import { env } from "@/lib/env";
import { ChainUnavailableError, getChainClient, type ChainClient, type IncomingTx } from "@/lib/zcash";
import { getCall } from "./calls";
import { applyIncoming } from "./match";
import type { Call, Payment } from "./schema";
import { writeStore } from "./store";

const SETTLED_AFTER_SECONDS = 60 * 60;
/** Fixture mode: how long a new call waits for its simulated payment, so screens show both states. */
const SIMULATED_AFTER_SECONDS = 4;

// On globalThis for the same reason as the store queue: routes may load this module separately.
const shared = globalThis as typeof globalThis & { z402Refreshes?: Map<string, Promise<Call | null>> };

const now = () => Math.floor(Date.now() / 1000);

/** Reads only from a synced wallet: one that is behind would make a paid call look unpaid. */
async function readIncoming(client: ChainClient, address: string): Promise<IncomingTx[]> {
  try {
    if (!(await client.status()).ready) throw new ChainUnavailableError("the wallet is still syncing");
    return await client.listIncoming({ address });
  } catch (err) {
    if (err instanceof ChainUnavailableError) throw err;
    throw new ChainUnavailableError("the chain answer could not be read", { cause: err });
  }
}

/**
 * Fixture mode has no chain, so nobody could ever pay a new call. This stands in for the wallet: it
 * has no txid and never confirms. Only the fixture client leads here, and the UI labels its data.
 */
function simulatePayment(call: Call, found: Payment, at: number): Payment {
  if (call.payment.status === "seen") return call.payment;
  const seenAt = call.createdAt + SIMULATED_AFTER_SECONDS;
  if (found.status !== "requested" || at < seenAt) return found;
  return { ...found, status: "seen", paidZat: call.amountZat, seenAt };
}

async function refresh(id: string): Promise<Call | null> {
  const call = await getCall(id);
  if (!call) return null;
  const settledAt = (call.servedAt ?? Infinity) + SETTLED_AFTER_SECONDS;
  // a confirmation that late may be the time of a late look, which another read corrects
  const { status, confirmedAt } = call.payment;
  if (now() > settledAt && status === "confirmed" && (confirmedAt ?? 0) <= settledAt) return call;
  // a testnet call in the store means nothing to the mainnet wallet, and the other way round
  if (call.network !== env().ZCASH_NETWORK) return call;
  const client = getChainClient();
  let txs: IncomingTx[];
  try {
    txs = await readIncoming(client, call.address);
  } catch (err) {
    // nothing is decided by a served call, so its receipt shows the last known payment instead of an error
    const stored = await getCall(id);
    if (stored?.servedAt != null) {
      // no call id here: it works like a bearer ticket
      console.warn("chain read failed, a served call was answered from the store:", err);
      return stored;
    }
    throw err;
  }
  const at = now();
  const update = (current: Call) => {
    const payment = applyIncoming(current, txs, at);
    return client.source === "fixture" ? simulatePayment(current, payment, at) : payment;
  };

  // the call may have been served during the chain read, so work from the stored one, not `call`
  const stored = await getCall(id);
  if (!stored || isDeepStrictEqual(update(stored), stored.payment)) return stored;
  return writeStore((store) => {
    const current = store.calls.find((c) => c.id === id);
    if (!current) return null;
    current.payment = update(current);
    return current;
  });
}

/**
 * Updates `payment` from the chain and returns the stored call. When the chain cannot be read it
 * changes nothing: a served call comes back as stored, any other throws ChainUnavailableError.
 * Requests that overlap share one read, so an older answer never replaces a newer one.
 */
export function refreshCall(id: string): Promise<Call | null> {
  const running = (shared.z402Refreshes ??= new Map());
  const current = running.get(id);
  if (current) return current;
  const next = refresh(id).finally(() => running.delete(id));
  running.set(id, next);
  return next;
}

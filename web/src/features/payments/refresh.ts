import { isDeepStrictEqual } from "node:util";
import { env } from "@/lib/env";
import { ChainUnavailableError, getChainClient, type ChainClient, type IncomingTx } from "@/lib/zcash";
import { getCall } from "./calls";
import { applyIncoming } from "./match";
import type { Call } from "./schema";
import { writeStore } from "./store";

const SETTLED_AFTER_SECONDS = 60 * 60;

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

async function refresh(id: string): Promise<Call | null> {
  const call = await getCall(id);
  if (!call) return null;
  if (call.servedAt !== null && now() - call.servedAt > SETTLED_AFTER_SECONDS) return call;
  // a testnet call in the store means nothing to the mainnet wallet, and the other way round
  if (call.network !== env().ZCASH_NETWORK) return call;
  const txs = await readIncoming(getChainClient(), call.address);
  const at = now();

  // the call may have been served during the chain read, so work from the stored one, not `call`
  const stored = await getCall(id);
  if (!stored || isDeepStrictEqual(applyIncoming(stored, txs, at), stored.payment)) return stored;
  return writeStore((store) => {
    const current = store.calls.find((c) => c.id === id);
    if (!current) return null;
    current.payment = applyIncoming(current, txs, at);
    return current;
  });
}

/**
 * Updates `payment` from the chain and returns the stored call. Throws ChainUnavailableError and
 * changes nothing when the chain cannot be read. Requests that overlap share one read, so an older
 * answer never replaces a newer one.
 */
export function refreshCall(id: string): Promise<Call | null> {
  const running = (shared.z402Refreshes ??= new Map());
  const current = running.get(id);
  if (current) return current;
  const next = refresh(id).finally(() => running.delete(id));
  running.set(id, next);
  return next;
}

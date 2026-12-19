import { CALL_HEADER, PaymentChallengeSchema, type PaymentChallenge } from "@/features/paywall";
import { env } from "@/lib/env";
import { ChainRpcError, ChainUnavailableError, checkAddress, type Network } from "@/lib/zcash";
import type { SpendClient } from "./spend";

export type PayingEvent =
  | { type: "challenge"; challenge: PaymentChallenge }
  | { type: "paid"; callId: string; txid: string }
  | { type: "seen"; afterMs: number };

export type PayingFetchOptions = {
  spend: SpendClient;
  /** The most this call may cost, in zatoshi. */
  maxZat: number;
  pollMs?: number;
  /** How long to wait for the answer once the payment is sent. */
  timeoutMs?: number;
  /** The network the spending wallet is on; ZCASH_NETWORK when omitted. */
  network?: Network;
  fetch?: typeof fetch;
  onEvent?: (event: PayingEvent) => void;
};

/** The challenge broke one of our rules. Nothing was paid. */
export class PaymentRefusedError extends Error {}

/** Money left the wallet, or may have (txid is null), and there is no answer yet. Never pay again. */
export class PaidCallError extends Error {
  constructor(
    readonly callId: string,
    readonly txid: string | null,
    reason: string,
    options?: ErrorOptions,
  ) {
    super(
      `${reason}. Call ${callId}, txid ${txid ?? "unknown"}. Do not pay again: ` +
        `repeat the same request with header ${CALL_HEADER}: ${callId}`,
      options,
    );
  }
}

const ANSWERED = new Set([200, 409, 410]);
const attempted = new Set<string>();

/** Reads a 402 answer and applies every rule that must hold before we pay it. */
export async function readChallenge(res: Response, maxZat: number, network: Network): Promise<PaymentChallenge> {
  const parsed = PaymentChallengeSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new PaymentRefusedError("the 402 answer is not a z402 payment challenge");
  const challenge = parsed.data;
  if (challenge.network !== network) {
    throw new PaymentRefusedError(`the challenge is for network ${challenge.network}, the wallet is on ${network}`);
  }
  const address = checkAddress(challenge.address, network);
  if (!address.ok) throw new PaymentRefusedError(`the challenge address was refused: ${address.reason}`);
  // written so that a NaN limit refuses too
  if (!(challenge.amountZat <= maxZat)) {
    throw new PaymentRefusedError(`the call costs ${challenge.amountZat} zat, over the limit of ${maxZat} zat`);
  }
  return challenge;
}

async function payOnce(challenge: PaymentChallenge, spend: SpendClient): Promise<string> {
  const { callId, address, amountZat, memo } = challenge;
  if (attempted.has(callId)) throw new PaymentRefusedError(`call ${callId} was already paid or tried, not paying twice`);
  attempted.add(callId);
  try {
    return (await spend.send({ address, amountZat, memo })).txid;
  } catch (err) {
    if (err instanceof ChainRpcError || err instanceof ChainUnavailableError) throw err;
    const reason = err instanceof Error ? err.message : "the payment may have gone out";
    throw new PaidCallError(callId, null, reason, { cause: err });
  }
}

/**
 * fetch that pays a z402 challenge once and retries until the call is answered. A request that
 * already carries the call header is never paid for: its answer is returned as it is.
 */
export async function payingFetch(url: string | URL, init: RequestInit, opts: PayingFetchOptions): Promise<Response> {
  const { spend, maxZat, pollMs = 2000, timeoutMs = 120_000, fetch: fetchImpl = fetch, onEvent } = opts;

  // The server ties the payment to the exact body, so streams and forms are read once and resent as bytes.
  const original = new Request(url, init);
  const headers = new Headers(original.headers);
  const body = original.body ? await original.arrayBuffer() : undefined;
  const request: RequestInit = { ...init, headers, body };

  const first = await fetchImpl(url, request);
  if (first.status !== 402 || headers.has(CALL_HEADER)) return first;

  const challenge = await readChallenge(first, maxZat, opts.network ?? env().ZCASH_NETWORK);
  onEvent?.({ type: "challenge", challenge });
  init.signal?.throwIfAborted();
  const { callId } = challenge;
  const txid = await payOnce(challenge, spend);
  onEvent?.({ type: "paid", callId, txid });

  headers.set(CALL_HEADER, callId);
  const paidAt = Date.now();
  const deadline = paidAt + timeoutMs;
  let last = "no answer";
  for (;;) {
    const askedAt = Date.now();
    const limit = new AbortController();
    const timer = setTimeout(() => limit.abort(), Math.max(0, deadline - askedAt));
    const signal = init.signal ? AbortSignal.any([init.signal, limit.signal]) : limit.signal;
    try {
      const res = await fetchImpl(url, { ...request, signal });
      if (ANSWERED.has(res.status)) {
        if (res.status === 200) onEvent?.({ type: "seen", afterMs: askedAt - paidAt });
        return res;
      }
      last = `last answer ${res.status}`;
      await res.body?.cancel();
    } catch (err) {
      last = err instanceof Error ? err.message : "network error";
    } finally {
      clearTimeout(timer);
    }
    if (init.signal?.aborted) throw new PaidCallError(callId, txid, "the request was aborted after paying");
    if (Date.now() + pollMs > deadline) {
      throw new PaidCallError(callId, txid, `paid, but not served within ${timeoutMs} ms (${last})`);
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

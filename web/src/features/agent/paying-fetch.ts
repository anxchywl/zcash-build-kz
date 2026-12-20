import {
  PAYMENT_HEADER,
  PaymentChallengeSchema,
  SCHEME,
  X402_VERSION,
  type PaymentPayload,
  type PaymentRequirements,
} from "@/features/paywall";
import { env } from "@/lib/env";
import {
  ChainRpcError,
  ChainUnavailableError,
  checkAddress,
  MEMO_MAX_BYTES,
  memoByteLength,
  parsePaymentUri,
  type Network,
} from "@/lib/zcash";
import type { SpendClient } from "./spend";

export type PayingEvent =
  | { type: "challenge"; challenge: PaymentRequirements }
  | { type: "paid"; callId: string; txid: string }
  | { type: "seen"; afterMs: number };

export type PayingFetchOptions = {
  spend: SpendClient;
  /** The most this call may cost, network fee included, in zatoshi. */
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

const ZCASH_NETWORKS = { test: "zcash-testnet", main: "zcash-mainnet" } as const;

/** The X-PAYMENT value that names a paid call. */
export function paymentHeader(callId: string, network: Network): string {
  const payment: PaymentPayload = {
    x402Version: X402_VERSION,
    scheme: SCHEME,
    network: ZCASH_NETWORKS[network],
    payload: { callId },
  };
  return Buffer.from(JSON.stringify(payment)).toString("base64url");
}

/** Money left the wallet, or may have (txid is null), and there is no answer yet. Never pay again. */
export class PaidCallError extends Error {
  readonly callId: string;

  constructor(
    { callId, network }: PaymentRequirements["extra"],
    readonly txid: string | null,
    reason: string,
    options?: ErrorOptions,
  ) {
    super(
      `${reason}. Call ${callId}, txid ${txid ?? "unknown"}. Do not pay again: ` +
        `repeat the same request with header ${PAYMENT_HEADER}: ${paymentHeader(callId, network)}`,
      options,
    );
    this.callId = callId;
  }
}

const MAX_ANSWER_BYTES = 256 * 1024;
const ANSWERED = new Set([200, 409, 410]);
const attempted = new Set<string>();

/** Reads at most MAX_ANSWER_BYTES, so a huge answer cannot fill the memory. */
export async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value.subarray(0, MAX_ANSWER_BYTES - bytes), { stream: true });
    bytes += value.byteLength;
    if (bytes < MAX_ANSWER_BYTES) continue;
    reader.cancel().catch(() => undefined);
    break;
  }
  return text;
}

/** True when the payment link asks for the address and amount the challenge itself names. */
function linkMatches({ payTo, maxAmountRequired, extra }: PaymentRequirements, network: Network): boolean {
  try {
    const link = parsePaymentUri(extra.uri, network);
    return link.address === payTo && link.amountZat === Number(maxAmountRequired);
  } catch {
    return false;
  }
}

/** Reads a 402 answer and applies every rule that must hold before we pay it. */
export async function readChallenge(res: Response, maxZat: number, network: Network): Promise<PaymentRequirements> {
  const parsed = PaymentChallengeSchema.safeParse(await readCapped(res).then(JSON.parse).catch(() => null));
  if (!parsed.success) throw new PaymentRefusedError("the 402 answer is not a Zatoll payment challenge");
  const challenge = parsed.data.accepts[0];
  const { extra } = challenge;
  if (challenge.network !== ZCASH_NETWORKS[network] || extra.network !== network) {
    throw new PaymentRefusedError(
      `the challenge is for ${challenge.network} (${extra.network}), the wallet is on ${ZCASH_NETWORKS[network]}`,
    );
  }
  if (extra.source === "fixture" && env().CHAIN_SOURCE === "zecd") {
    throw new PaymentRefusedError("the API is a demo that simulates payments, coins sent to it would be lost");
  }
  const address = checkAddress(challenge.payTo, network);
  if (!address.ok) throw new PaymentRefusedError(`the challenge address was refused: ${address.reason}`);
  if (!linkMatches(challenge, network)) {
    throw new PaymentRefusedError("the payment link names another address or amount than the challenge");
  }
  if (memoByteLength(extra.memo) > MEMO_MAX_BYTES) throw new PaymentRefusedError("the challenge memo is over 512 bytes");
  const costZat = Number(challenge.maxAmountRequired) + extra.feeHintZat;
  // written so that a NaN limit refuses too
  if (!Number.isSafeInteger(costZat) || !(costZat <= maxZat)) {
    throw new PaymentRefusedError(`the call costs ${costZat} zat with the fee, over the limit of ${maxZat} zat`);
  }
  return challenge;
}

async function payOnce({ payTo, maxAmountRequired, extra }: PaymentRequirements, spend: SpendClient): Promise<string> {
  const { callId, memo } = extra;
  if (attempted.has(callId)) throw new PaymentRefusedError(`call ${callId} was already paid or tried, not paying twice`);
  attempted.add(callId);
  try {
    return (await spend.send({ address: payTo, amountZat: Number(maxAmountRequired), memo })).txid;
  } catch (err) {
    if (err instanceof ChainRpcError || err instanceof ChainUnavailableError) throw err;
    const reason = err instanceof Error ? err.message : "the payment may have gone out";
    throw new PaidCallError(extra, null, reason, { cause: err });
  }
}

/**
 * fetch that pays a z402 challenge once and retries until the call is answered. A request that
 * already carries the payment header is never paid for: its answer is returned as it is.
 */
export async function payingFetch(url: string | URL, init: RequestInit, opts: PayingFetchOptions): Promise<Response> {
  const { spend, maxZat, pollMs = 2000, timeoutMs = 120_000, fetch: fetchImpl = fetch, onEvent } = opts;

  // The server ties the payment to the exact body, so streams and forms are read once and resent as bytes.
  const original = new Request(url, init);
  const headers = new Headers(original.headers);
  const body = original.body ? await original.arrayBuffer() : undefined;
  const request: RequestInit = { ...init, headers, body };

  const first = await fetchImpl(url, request);
  if (first.status !== 402 || headers.has(PAYMENT_HEADER)) return first;

  const challenge = await readChallenge(first, maxZat, opts.network ?? env().ZCASH_NETWORK);
  onEvent?.({ type: "challenge", challenge });
  init.signal?.throwIfAborted();
  const { extra } = challenge;
  const txid = await payOnce(challenge, spend);
  onEvent?.({ type: "paid", callId: extra.callId, txid });

  headers.set(PAYMENT_HEADER, paymentHeader(extra.callId, extra.network));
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
    if (init.signal?.aborted) throw new PaidCallError(extra, txid, "the request was aborted after paying");
    if (Date.now() + pollMs > deadline) {
      throw new PaidCallError(extra, txid, `paid, but not served within ${timeoutMs} ms (${last})`);
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

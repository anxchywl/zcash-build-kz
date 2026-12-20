import { checkAddress } from "./address";
import { memoFromBase64Url, memoToBase64Url } from "./memo";
import type { Network } from "./types";
import { formatZec, parseZec } from "./zatoshi";

// ZIP-321 single-payment request: zcash:<address>?amount=&memo=&label=&message=
// label and message stay in the payer's wallet; only the memo goes on chain.
export type PaymentRequest = {
  address: string;
  amountZat: number;
  memo?: string;
  label?: string;
  message?: string;
};

export class PaymentRequestError extends Error {}

export function buildPaymentUri(req: PaymentRequest, network: Network): string {
  const check = checkAddress(req.address, network);
  if (!check.ok) throw new PaymentRequestError(`address rejected: ${check.reason}`);
  if (req.amountZat <= 0) throw new PaymentRequestError("amount must be above zero");
  const params: string[] = [`amount=${formatZec(req.amountZat)}`];
  if (req.memo !== undefined) params.push(`memo=${memoToBase64Url(req.memo)}`);
  if (req.label) params.push(`label=${encodeURIComponent(req.label)}`);
  if (req.message) params.push(`message=${encodeURIComponent(req.message)}`);
  return `zcash:${req.address.trim()}?${params.join("&")}`;
}

/** Parses the single-payment form we build. Multi-payment URIs (amount.1=...) are rejected. */
export function parsePaymentUri(uri: string, network: Network): PaymentRequest {
  const m = /^zcash:([a-z0-9]+)(?:\?(.*))?$/.exec(uri.trim());
  if (!m) throw new PaymentRequestError("not a zcash: URI");
  const [, address, query = ""] = m;
  const check = checkAddress(address, network);
  if (!check.ok) throw new PaymentRequestError(`address rejected: ${check.reason}`);
  return { address, amountZat: 0, ...parsePaymentParams(query) };
}

/** The part after "?", for any address. amountZat is missing when the link names no amount. */
export function parsePaymentParams(query: string): Partial<Omit<PaymentRequest, "address">> {
  const req: Partial<Omit<PaymentRequest, "address">> = {};
  const seen = new Set<string>();
  for (const part of query.split("&").filter(Boolean)) {
    const key = part.split("=", 1)[0];
    const value = part.slice(key.length + 1);
    if (seen.has(key)) throw new PaymentRequestError(`duplicate parameter ${key}`);
    seen.add(key);
    if (key === "amount") req.amountZat = parseZec(value);
    else if (key === "memo") req.memo = memoFromBase64Url(value);
    else if (key === "label") req.label = decodeURIComponent(value);
    else if (key === "message") req.message = decodeURIComponent(value);
    else if (key.startsWith("req-")) throw new PaymentRequestError(`unsupported required parameter ${key}`);
    else if (key.includes(".")) throw new PaymentRequestError("multi-payment URIs are not supported");
  }
  return req;
}

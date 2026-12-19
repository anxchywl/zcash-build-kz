// Types only: the feature indexes also export server code (node:fs), which must stay out of the browser bundle.
import type { CallPublic } from "@/features/payments";
import type {
  ApiError,
  PAYMENT_HEADER,
  PaidResponse,
  PaymentChallenge,
  PaymentPayload,
  PaymentRequirements,
  SummarizeRequest,
} from "@/features/paywall";

const HEADER: typeof PAYMENT_HEADER = "x-payment";
const CALL_ID = /^[a-z0-9]{12}$/;
const POLL_TIMEOUT_MS = 15_000;
const SUMMARY_TIMEOUT_MS = 120_000;

/** status 0 means the server did not answer or the answer made no sense. */
export type Problem = { status: number; detail?: string };
export type SummarizeResult =
  | { kind: "paid"; paid: PaidResponse }
  | { kind: "terms"; terms: PaymentRequirements }
  | { kind: "problem"; problem: Problem };

function encodePayment(network: PaymentRequirements["network"], callId: string): string {
  const payload: PaymentPayload = { x402Version: 1, scheme: "zcash-shielded", network, payload: { callId } };
  return btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Without a call this asks for a payment request. With one it asks for the paid result. */
export async function postSummarize(
  text: string,
  call?: { id: string; network: PaymentRequirements["network"] },
): Promise<SummarizeResult> {
  const unreadable: SummarizeResult = { kind: "problem", problem: { status: 0 } };
  try {
    const body: SummarizeRequest = { text: text.trim() };
    const res = await fetch("/api/summarize", {
      method: "POST",
      headers: { "content-type": "application/json", ...(call && { [HEADER]: encodePayment(call.network, call.id) }) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(SUMMARY_TIMEOUT_MS),
    });
    const data: unknown = await res.json().catch(() => null);
    if (res.status === 200) {
      const paid = data as PaidResponse | null;
      return paid?.call && typeof paid.output === "string" && paid.receiptUrl?.startsWith("/calls/")
        ? { kind: "paid", paid }
        : unreadable;
    }
    if (res.status === 402) {
      const terms = (data as PaymentChallenge | null)?.accepts?.[0];
      return terms?.extra?.uri?.startsWith("zcash:") ? { kind: "terms", terms } : unreadable;
    }
    return { kind: "problem", problem: { status: res.status, detail: (data as ApiError | null)?.error } };
  } catch {
    return unreadable;
  }
}

/** Returns the HTTP status when the call cannot be read, 0 when the server did not answer. */
export async function fetchCall(id: string, signal: AbortSignal): Promise<CallPublic | number> {
  if (!CALL_ID.test(id)) return 404;
  try {
    const res = await fetch(`/api/calls/${id}`, {
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(POLL_TIMEOUT_MS)]),
    });
    return res.ok ? ((await res.json()) as CallPublic) : res.status;
  } catch {
    return 0;
  }
}

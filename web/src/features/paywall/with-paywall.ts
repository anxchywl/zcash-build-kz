import { createHmac } from "node:crypto";
import { z } from "zod";
import { env, requestHashKey } from "@/lib/env";
import { createRateLimiter, clientIp } from "@/lib/rate-limit";
import { ChainUnavailableError } from "@/lib/zcash";
import { createCall, getCall, isPaid, isPurged, markServed, refreshCall, toPublic, type Call, type CallResult } from "@/features/payments";
import { authenticateHeader, toChallenge, toZcashNetwork } from "./challenge";
import type { Offer } from "./price-list";
import { PAYMENT_HEADER, PaymentPayloadSchema, RECEIPT_HEADER, type ApiError, type PaidResponse } from "./schema";

export type PaywallHandler<T> = (req: Request, ctx: { call: Call; body: T }) => Promise<CallResult>;

export type PaywallOptions<T> = {
  route: string;
  priceZat: number;
  schema: z.ZodType<T>;
  /** shown in accepts[0].description */
  description: string;
  /** default: 0 on testnet, 1 on mainnet, where a payment that is never mined costs real money */
  minConfirmations?: number;
  ttlSeconds?: number;
};

const MAX_BODY_BYTES = 64 * 1024;
const PURGED_HINT = "The result was deleted 24 hours after it was served";
const RETRY_HINT = "Payment is kept. Retry with the same call id.";

/** 10 challenges per minute per IP. Shared by every paid route in this process. */
export const challengeLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });
const locks = new Map<string, Promise<unknown>>();

class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly hint?: string) {
    super(message);
  }
}

function json(status: number, body: unknown): Response {
  return Response.json(body, { status });
}

function errorResponse(status: number, error: string, hint?: string): Response {
  const body: ApiError = hint ? { error, hint } : { error };
  return json(status, body);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Keyed, so whoever reads the store cannot test a guessed text against it. */
function hashBody(body: unknown): string {
  return createHmac("sha256", requestHashKey()).update(canonical(body)).digest("hex");
}

/** Trusts content-length only to refuse early; the count while reading is the real limit. */
async function readText(req: Request): Promise<string> {
  const tooLarge = () => new HttpError(413, "Request body is too large");
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) throw tooLarge();
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_BODY_BYTES) {
      // Not awaited: the answer must not wait for the sender.
      reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    text += decoder.decode(value, { stream: true });
  }
}

async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const raw = await readText(req);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body is not valid JSON");
  }
  const parsed = schema.safeParse(data);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  const status = parsed.error.issues.some((i) => i.code === "too_big") ? 413 : 400;
  throw new HttpError(status, `Invalid request: ${issue?.path.join(".") || "body"} ${issue?.message ?? ""}`.trim());
}

function readPayment(header: string): string {
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(header, "base64url").toString("utf8"));
  } catch {
    throw new HttpError(400, "X-PAYMENT is not base64url JSON");
  }
  const parsed = PaymentPayloadSchema.safeParse(decoded);
  if (!parsed.success) throw new HttpError(400, "X-PAYMENT does not match the zcash-shielded payload");
  if (parsed.data.network !== toZcashNetwork(env().ZCASH_NETWORK)) {
    throw new HttpError(400, `X-PAYMENT is for ${parsed.data.network}, this server runs on another network`);
  }
  return parsed.data.payload.callId;
}

function nothingSeenAndExpired(call: Call): boolean {
  const expired = call.payment.status === "expired" || Math.floor(Date.now() / 1000) > call.expiresAt;
  return expired && call.payment.paidZat === 0 && call.payment.seenAt === null;
}

function paid(call: Call): Response {
  if (isPurged(call)) return errorResponse(410, "This call was served and its result is gone", PURGED_HINT);
  const result = call.result as CallResult;
  const body: PaidResponse = { output: result.output, model: result.model, call: toPublic(call), receiptUrl: `/calls/${call.id}` };
  return Response.json(body, { headers: { [RECEIPT_HEADER]: body.receiptUrl } });
}

/** Runs fn for one call id at a time, so two concurrent retries run the handler once. */
async function withLock<R>(id: string, fn: () => Promise<R>): Promise<R> {
  const previous = locks.get(id) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(fn);
  locks.set(id, run);
  try {
    return await run;
  } finally {
    if (locks.get(id) === run) locks.delete(id);
  }
}

export function withPaywall<T>(handler: PaywallHandler<T>, options: PaywallOptions<T>) {
  const { route, priceZat, schema, description, ttlSeconds = 600 } = options;
  // read per call: the route module also loads at build time, when the network is not set
  const confirmations = () => options.minConfirmations ?? (env().ZCASH_NETWORK === "main" ? 1 : 0);

  function paymentRequired(call: Call): Response {
    const body = toChallenge(call, description);
    return Response.json(body, { status: 402, headers: { "WWW-Authenticate": authenticateHeader(body) } });
  }

  async function challenge(req: Request, body: T): Promise<Response> {
    if (!challengeLimiter.hit(clientIp(req))) {
      return errorResponse(429, "Too many payment challenges from this address", "Wait a minute, then retry.");
    }
    const call = await createCall({ route, amountZat: priceZat, requestHash: hashBody(body), minConfirmations: confirmations(), ttlSeconds });
    return paymentRequired(call);
  }

  async function serve(req: Request, body: T, callId: string): Promise<Response> {
    // A served call answers from the store, so a retry still works while the chain is down.
    const stored = await getCall(callId);
    const call = stored?.servedAt != null ? stored : await refreshCall(callId);
    if (!call || call.route !== route) return errorResponse(404, "Unknown call id", "Send the request without X-PAYMENT to get a new call.");
    if (call.requestHash !== hashBody(body)) {
      return errorResponse(409, "This call was issued for a different request body", "Retry with the exact body of the first request.");
    }
    if (call.servedAt !== null) return paid(call);
    if (!isPaid(call)) {
      if (nothingSeenAndExpired(call)) return errorResponse(410, "This call expired with no payment", "Send the request without X-PAYMENT to get a new call.");
      return paymentRequired(call);
    }
    return withLock(call.id, async () => {
      const current = (await getCall(call.id)) ?? call;
      if (current.servedAt !== null) return paid(current);
      let result: CallResult;
      try {
        result = await handler(req, { call: current, body });
      } catch (err) {
        // the caller gets no reason, so the operator needs it here: this call is paid and not served
        const reason = err instanceof Error ? err.message.replace(/\p{C}/gu, " ").slice(0, 200) : "unknown error";
        console.error(`call ${current.id} is paid, but ${route} failed: ${reason}`);
        return errorResponse(502, "The paid service failed", RETRY_HINT);
      }
      if (result.output.trim() === "") return errorResponse(502, "The paid service returned no output", RETRY_HINT);
      return paid(await markServed(current.id, result));
    });
  }

  const offer = (): Offer => ({
    method: "POST", path: `/api/${route}`, description, priceZat, minConfirmations: confirmations(), body: z.toJSONSchema(schema, { io: "input" }),
  });

  async function paywalled(req: Request): Promise<Response> {
    try {
      const header = req.headers.get(PAYMENT_HEADER);
      const callId = header === null ? null : readPayment(header);
      const body = await readBody(req, schema);
      return callId === null ? await challenge(req, body) : await serve(req, body, callId);
    } catch (err) {
      if (err instanceof HttpError) return errorResponse(err.status, err.message, err.hint);
      if (err instanceof ChainUnavailableError) return errorResponse(503, "Chain unavailable", "Retry in a minute. No payment state was changed.");
      throw err;
    }
  }
  return Object.assign(paywalled, { offer });
}

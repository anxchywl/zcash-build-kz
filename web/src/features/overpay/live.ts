import type { z } from "zod";
import type { OverpayConfig } from "@/lib/env";
import {
  AI_INFERENCE_LISTING_ID,
  AllowanceAddressResponseSchema,
  CreateOrderResponseSchema,
  ErrorBodySchema,
  InferenceDeliverySchema,
  MerchantCreditsResponseSchema,
  OrderResponseSchema,
  type InferResult,
  type Order,
  type OverpayClient,
} from "./schema";

export class OverpayError extends Error {
  constructor(
    message: string,
    /** Overpay or the model provider is failing, not our key, credits or request. */
    readonly serviceDown = false,
  ) {
    super(message);
  }
}
/** The key is missing, wrong or revoked (401). */
export class OverpayAuthError extends OverpayError {}
/** Credits do not cover the order, or the key's spend limit is reached. */
export class OverpayCreditsError extends OverpayError {
  constructor(
    readonly reason: "insufficient_credits" | "spend_limit_reached",
    message: string,
  ) {
    super(message);
  }
}
/** The order was not delivered in time. */
export class OverpayTimeoutError extends OverpayError {
  constructor(message: string) {
    super(message, true);
  }
}
/** The order ended without usable output: failed, refused by the seller, empty or malformed. */
export class OverpayOutputError extends OverpayError {}

/** Error messages reach the server log. Overpay and its sellers may send any text, so only short codes and ids pass. */
const safe = (text: string | null | undefined) => (text && /^[a-z0-9_-]{1,64}$/.test(text) ? text : "no readable code");

const UPSTREAM_DOWN = "upstream_unavailable";

const DONE_WITHOUT_OUTPUT = new Set(["failed", "cancelled", "rejected"]);

export type LiveOptions = {
  config: OverpayConfig;
  fetch?: typeof fetch;
  pollMs?: number;
  timeoutMs?: number;
};

export function createLiveClient({ config, fetch: f = fetch, pollMs = 1000, timeoutMs = 60_000 }: LiveOptions): OverpayClient {
  /** Every request, body included, is aborted at the deadline, so a hung connection still ends in a timeout. */
  async function call<S extends z.ZodType>(path: string, schema: S, deadline: number, init?: RequestInit): Promise<z.infer<S>> {
    const signal = AbortSignal.timeout(Math.max(0, deadline - Date.now()));
    const label = path.replace(/^\/orders\/.+/, "/orders/{id}");
    const timedOut = () => new OverpayTimeoutError(`Overpay did not answer ${label} in ${timeoutMs / 1000} s`);
    let res: Response;
    try {
      res = await f(`${config.apiUrl}${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
        cache: "no-store",
        signal,
      });
    } catch {
      throw signal.aborted ? timedOut() : new OverpayError(`Overpay could not be reached for ${label}`, true);
    }
    const body: unknown = await res.json().catch(() => undefined);
    if (signal.aborted) throw timedOut();
    if (res.status === 401) throw new OverpayAuthError("Overpay refused the API key");
    if (res.status === 402) throw creditsError(ErrorBodySchema.safeParse(body).data?.code);
    if (!res.ok) {
      const code = safe(ErrorBodySchema.safeParse(body).data?.code);
      throw new OverpayError(`Overpay answered ${res.status} (${code}) for ${label}`, res.status >= 500);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new OverpayError(`Overpay sent an unexpected response for ${label}`);
    return parsed.data;
  }

  return {
    async infer({ model, prompt }) {
      const deadline = Date.now() + timeoutMs;
      const created = await call("/orders", CreateOrderResponseSchema, deadline, {
        method: "POST",
        body: JSON.stringify({
          listing_id: AI_INFERENCE_LISTING_ID,
          buyer_note: JSON.stringify({ model, prompt }),
          pay: "merchant_credits",
        }),
      });
      const payment = created.payment?.status;
      if (payment !== "fully_paid" && payment !== "already_paid") throw creditsError(created.payment?.code ?? payment);
      let order = created.data;
      while (order.fulfillment_status !== "delivered") {
        if (DONE_WITHOUT_OUTPUT.has(order.fulfillment_status)) {
          const reason = order.rejection?.reason_code ?? order.fulfillment_error;
          throw new OverpayOutputError(`Overpay order ${order.fulfillment_status}: ${safe(reason)}`, reason === UPSTREAM_DOWN);
        }
        if (Date.now() >= deadline) throw new OverpayTimeoutError(`Overpay order ${safe(order.id)} not delivered in ${timeoutMs / 1000} s`);
        await new Promise((r) => setTimeout(r, pollMs));
        order = (await call(`/orders/${encodeURIComponent(order.id)}`, OrderResponseSchema, deadline)).data;
      }
      return resultFromOrder(order, model);
    },

    async balance() {
      const { data } = await call("/merchant_credits", MerchantCreditsResponseSchema, Date.now() + timeoutMs);
      // The list holds only balances above zero, so no core row means zero.
      const core = data.find((c) => c.holder_type === "organization" && c.core);
      return { balanceCents: core?.balance_cents ?? 0 };
    },

    async allowanceAddress() {
      const { data } = await call("/merchant_credits/allowance_address", AllowanceAddressResponseSchema, Date.now() + timeoutMs);
      return { address: data.address, requiredConfirmations: data.required_confirmations };
    },
  };
}

function creditsError(code: string | undefined): OverpayError {
  if (code === "spend_limit_reached") return new OverpayCreditsError(code, "The Overpay key's spend limit is reached");
  // no_credits and partial come from a pay that credits could not cover; 402 says insufficient_credits.
  if (code === "insufficient_credits" || code === "no_credits" || code === "partial") {
    return new OverpayCreditsError("insufficient_credits", "Overpay credits do not cover the order");
  }
  return new OverpayError(`Overpay could not pay the order (${safe(code)})`);
}

/** Reads the AI Inference deliverable of a delivered order. */
export function resultFromOrder(order: Order, requestedModel: string): InferResult {
  let json: unknown;
  try {
    json = JSON.parse(order.delivered_content ?? "");
  } catch {
    throw new OverpayOutputError(`Overpay order ${safe(order.id)} delivered no readable content`);
  }
  const parsed = InferenceDeliverySchema.safeParse(json);
  if (!parsed.success) throw new OverpayOutputError(`Overpay order ${safe(order.id)} delivered an unexpected shape`);
  const d = parsed.data;
  if (d.error) throw new OverpayOutputError(`The model failed: ${safe(d.reason_code)}`, d.reason_code === UPSTREAM_DOWN);
  // A filter in front of the model answers with a canned refusal and zero tokens; that is no summary.
  if (d.usage?.completion_tokens === 0) throw new OverpayOutputError(`The request was refused before the model ran (order ${safe(order.id)})`);
  const output = d.description?.trim() ?? "";
  if (!output) throw new OverpayOutputError(`Overpay order ${safe(order.id)} delivered empty output`);
  return { output, model: d.model ?? requestedModel, costCents: d.charged_cents ?? order.settled_amount_cents, orderId: order.id };
}

import { z } from "zod";
import { NetworkSchema, SourceSchema } from "@/lib/zcash/types";
import { CallOperatorSchema, CallPublicSchema, PaymentStatusSchema, TopupSchema } from "@/features/payments";

// Frozen at spec time (SPEC.md, Architecture): the HTTP shapes every lane builds against.
// The 402 body and the X-PAYMENT header follow the x402 layout with a "zcash-shielded" scheme.
export const PAYMENT_HEADER = "x-payment";
/** On every 200 of a paid route: the path of the public receipt. */
export const RECEIPT_HEADER = "zatoll-receipt";
export const X402_VERSION = 1;
export const SCHEME = "zcash-shielded";

export const ZcashNetworkSchema = z.enum(["zcash-testnet", "zcash-mainnet"]);

export const SummarizeRequestSchema = z.object({
  text: z.string().trim().min(1).max(8000),
});
export type SummarizeRequest = z.infer<typeof SummarizeRequestSchema>;

/** z402 fields inside accepts[].extra. */
export const ZcashExtraSchema = z.object({
  callId: z.string().regex(/^[a-z0-9]{12}$/),
  network: NetworkSchema,
  /** "fixture": a demo server that simulates payments, so nothing should be paid */
  source: SourceSchema.optional(),
  /** ZIP-321 URI with address, amount and memo */
  uri: z.string().startsWith("zcash:"),
  memo: z.string().max(512),
  /** the payer adds the ZIP-317 fee on top; 10000 zat for a 2-action Orchard send */
  feeHintZat: z.number().int().nonnegative(),
  minConfirmations: z.number().int().min(0).max(10),
  expiresAt: z.number().int().positive(),
  status: PaymentStatusSchema,
  /** zatoshi still missing when status is underpaid, else 0 */
  missingZat: z.number().int().nonnegative(),
  /** GET this to poll the call */
  statusUrl: z.string().startsWith("/api/calls/"),
});

export const PaymentRequirementsSchema = z.object({
  scheme: z.literal(SCHEME),
  network: ZcashNetworkSchema,
  /** integer zatoshi as a decimal string, as x402 carries amounts */
  maxAmountRequired: z.string().regex(/^[1-9][0-9]*$/),
  resource: z.string().startsWith("/"),
  description: z.string(),
  mimeType: z.literal("application/json"),
  /** Orchard-only unified address, one per call */
  payTo: z.string().min(1),
  maxTimeoutSeconds: z.number().int().positive(),
  asset: z.literal("ZEC"),
  extra: ZcashExtraSchema,
});
export type PaymentRequirements = z.infer<typeof PaymentRequirementsSchema>;

/** Body of every 402 answer. */
export const PaymentChallengeSchema = z.object({
  x402Version: z.literal(X402_VERSION),
  error: z.string(),
  accepts: z.array(PaymentRequirementsSchema).length(1),
});
export type PaymentChallenge = z.infer<typeof PaymentChallengeSchema>;

/** Decoded X-PAYMENT header (base64url of this JSON). The payment itself is on chain; the
 *  header only names the call, so no secret travels in it. */
export const PaymentPayloadSchema = z.object({
  x402Version: z.literal(X402_VERSION),
  scheme: z.literal(SCHEME),
  network: ZcashNetworkSchema,
  payload: z.object({ callId: z.string().regex(/^[a-z0-9]{12}$/) }),
});
export type PaymentPayload = z.infer<typeof PaymentPayloadSchema>;

/** Body of a 200 answer from a paid route. */
export const PaidResponseSchema = z.object({
  output: z.string(),
  model: z.string(),
  call: CallPublicSchema,
  receiptUrl: z.string().startsWith("/calls/"),
});
export type PaidResponse = z.infer<typeof PaidResponseSchema>;

export const ApiErrorSchema = z.object({
  error: z.string(),
  /** what the caller can do next, in plain words */
  hint: z.string().optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

/** Operator only (Authorization: Bearer OPERATOR_TOKEN or the operator cookie). */
export const StatsSchema = z.object({
  network: NetworkSchema,
  source: SourceSchema,
  callsServed: z.number().int().nonnegative(),
  earnedZat: z.number().int().nonnegative(),
  aiCostCents: z.number().nonnegative(),
  /** null when Overpay is unreachable */
  overpayBalanceCents: z.number().nonnegative().nullable(),
  overpaySource: z.enum(["fixture", "live"]),
  lastTopup: TopupSchema.nullable(),
});
export type Stats = z.infer<typeof StatsSchema>;

/** Operator only. */
export const CallsListSchema = z.object({ calls: z.array(CallOperatorSchema) });
export type CallsList = z.infer<typeof CallsListSchema>;

export const OPERATOR_COOKIE = "z402_operator";

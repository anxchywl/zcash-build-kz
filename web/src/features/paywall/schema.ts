import { z } from "zod";
import { NetworkSchema, SourceSchema } from "@/lib/zcash/types";
import { CallPublicSchema, PaymentStatusSchema, TopupSchema } from "@/features/payments";

// Frozen at spec time (SPEC.md, Architecture): the HTTP shapes every lane builds against.
export const CALL_HEADER = "x-zcash-call";

export const SummarizeRequestSchema = z.object({
  text: z.string().trim().min(1).max(8000),
});
export type SummarizeRequest = z.infer<typeof SummarizeRequestSchema>;

/** Body of every 402 answer. */
export const PaymentChallengeSchema = z.object({
  version: z.literal("z402/1"),
  callId: z.string().regex(/^[a-z0-9]{12}$/),
  network: NetworkSchema,
  /** ZIP-321 URI with address, amount and memo */
  uri: z.string().startsWith("zcash:"),
  address: z.string().min(1),
  amountZat: z.number().int().positive(),
  memo: z.string().max(512),
  minConfirmations: z.number().int().min(0).max(10),
  expiresAt: z.number().int().positive(),
  status: PaymentStatusSchema,
  /** zatoshi still missing when status is underpaid, else 0 */
  missingZat: z.number().int().nonnegative(),
  /** GET this to poll the call */
  statusUrl: z.string().startsWith("/api/calls/"),
});
export type PaymentChallenge = z.infer<typeof PaymentChallengeSchema>;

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

export const CallsListSchema = z.object({ calls: z.array(CallPublicSchema) });
export type CallsList = z.infer<typeof CallsListSchema>;

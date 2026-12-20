import { z } from "zod";

/** Shapes from https://overpay.com/api/v1/docs (OpenAPI 3.0.3), only the fields we read. */

export const AI_INFERENCE_LISTING_ID = "7d695e95-6c9c-5a26-a685-57fec7f8bfad";

/** Cents can be fractional for sub-cent amounts. */
const Cents = z.number().nonnegative();

export const FulfillmentStatusSchema = z.enum([
  "pending",
  "awaiting_seller",
  "submitting",
  "processing",
  "placed",
  "shipping",
  "delivered",
  "failed",
  "cancelled",
  "rejected",
]);

export const OrderSchema = z.object({
  id: z.string().min(1),
  fulfillment_status: FulfillmentStatusSchema,
  fulfillment_error: z.string().nullable(),
  /** Why the seller rejected the order. */
  rejection: z.object({ reason_code: z.string() }).nullish(),
  settled_amount_cents: Cents,
  delivered_content: z.string().nullable().optional(),
});
export type Order = z.infer<typeof OrderSchema>;

export const OrderResponseSchema = z.object({ data: OrderSchema });

export const PaymentOutcomeSchema = z.object({
  status: z.enum(["fully_paid", "partial", "already_paid", "failed"]),
  code: z.string().optional(),
});

export const CreateOrderResponseSchema = z.object({
  data: OrderSchema,
  payment: PaymentOutcomeSchema.optional(),
});

/** The AI Inference listing's delivered_content_schema. */
export const InferenceDeliverySchema = z.object({
  error: z.boolean().optional(),
  reason_code: z.string().optional(),
  model: z.string().optional(),
  description: z.string().optional(),
  charged_cents: Cents.optional(),
  usage: z.object({ completion_tokens: z.number().int().nonnegative() }).optional(),
});

const SellerHeldCreditSchema = z.object({
  holder_type: z.literal("seller"),
  balance_cents: Cents,
});
const OrganizationHeldCreditSchema = z.object({
  holder_type: z.literal("organization"),
  core: z.boolean(),
  balance_cents: Cents,
});
export const MerchantCreditsResponseSchema = z.object({
  data: z.array(z.discriminatedUnion("holder_type", [SellerHeldCreditSchema, OrganizationHeldCreditSchema])),
});

export const AllowanceAddressResponseSchema = z.object({
  data: z.object({
    coin: z.literal("zcash"),
    address: z.string().min(1),
    required_confirmations: z.number().int().nonnegative(),
  }),
});

export const ErrorBodySchema = z.object({ error: z.string(), code: z.string() });

export type InferInput = {
  model: string;
  prompt: string;
  /** The paid call this answers. A retry of the same call then never buys a second answer. */
  callId?: string;
};
export type InferResult = { output: string; model: string; costCents: number; orderId: string };

export interface OverpayClient {
  infer(input: InferInput): Promise<InferResult>;
  balance(): Promise<{ balanceCents: number }>;
  allowanceAddress(): Promise<{ address: string; requiredConfirmations: number }>;
}

import { z } from "zod";
import { NetworkSchema } from "@/lib/zcash/types";

// Frozen at spec time (SPEC.md, Architecture). Change only through the moderator.
export const PaymentStatusSchema = z.enum(["requested", "seen", "confirmed", "underpaid", "expired"]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

const Zat = z.number().int().nonnegative();
const UnixSeconds = z.number().int().positive();

export const PaymentSchema = z.object({
  status: PaymentStatusSchema,
  paidZat: Zat,
  txids: z.array(z.string().regex(/^[0-9a-f]{64}$/)),
  seenAt: UnixSeconds.nullable(),
  confirmedAt: UnixSeconds.nullable(),
  height: z.number().int().positive().nullable(),
  /** true when the first payment arrived after expiresAt; the call is still served */
  late: z.boolean(),
});
export type Payment = z.infer<typeof PaymentSchema>;

export const CallResultSchema = z.object({
  model: z.string().min(1),
  costCents: z.number().nonnegative(),
  output: z.string(),
  /** Overpay order that produced the output, for docs/evidence; operator view only */
  overpayOrderId: z.string().min(1).optional(),
  /** how many secrets were masked before the text went to the model; never what they were */
  redacted: z.number().int().nonnegative().optional(),
});
export type CallResult = z.infer<typeof CallResultSchema>;

export const CallSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{12}$/),
  route: z.string().min(1),
  network: NetworkSchema,
  address: z.string().min(1),
  amountZat: Zat.positive(),
  memo: z.string().max(512),
  /** sha256 hex of the request body the call was issued for */
  requestHash: z.string().regex(/^[0-9a-f]{64}$/),
  minConfirmations: z.number().int().min(0).max(10),
  createdAt: UnixSeconds,
  expiresAt: UnixSeconds,
  payment: PaymentSchema,
  servedAt: UnixSeconds.nullable(),
  result: CallResultSchema.nullable(),
});
export type Call = z.infer<typeof CallSchema>;

/** What the operator sees (dashboard, behind the operator token): no request hash, no model output. */
export const CallOperatorSchema = CallSchema.omit({ requestHash: true, result: true }).extend({
  result: CallResultSchema.omit({ output: true }).nullable(),
});
export type CallOperator = z.infer<typeof CallOperatorSchema>;

/** What anyone with a call id sees (receipt, polling): no address, memo, txids or block
 *  height, so the web app never republishes what the viewing key protects. */
export const CallPublicSchema = CallOperatorSchema.omit({ address: true, memo: true, payment: true, result: true }).extend({
  payment: PaymentSchema.omit({ txids: true, height: true }),
  result: CallResultSchema.omit({ output: true, overpayOrderId: true }).nullable(),
});
export type CallPublic = z.infer<typeof CallPublicSchema>;

export const TopupSchema = z.object({
  txid: z.string().regex(/^[0-9a-f]{64}$/),
  network: NetworkSchema,
  amountZat: Zat.positive(),
  amountCents: z.number().int().positive(),
  at: UnixSeconds,
  /** calls whose earned ZEC paid for this top-up (the mainnet sale); empty for a manual one */
  fundedByCallIds: z.array(z.string().regex(/^[a-z0-9]{12}$/)).optional(),
});
export type Topup = z.infer<typeof TopupSchema>;

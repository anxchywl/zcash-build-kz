import { z } from "zod";
import { SummarizeRequestSchema, withPaywall } from "@/features/paywall";
import { getOverpayClient, LANGUAGES, translatePrompt } from "@/features/overpay";
import { env } from "@/lib/env";

const TranslateRequestSchema = SummarizeRequestSchema.extend({ to: z.enum(LANGUAGES).default("en") });

export const POST = withPaywall(
  async (_req, { call, body }) => {
    const result = await getOverpayClient().infer({ callId: call.id, model: env().OVERPAY_MODEL, prompt: translatePrompt(body.text, body.to) });
    return { output: result.output, model: result.model, costCents: result.costCents, overpayOrderId: result.orderId };
  },
  { route: "translate", priceZat: env().PRICE_ZAT, schema: TranslateRequestSchema, description: "One translation" },
);

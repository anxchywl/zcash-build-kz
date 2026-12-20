import { z } from "zod";
import { SummarizeRequestSchema, withPaywall } from "@/features/paywall";
import { getOverpayClient, LANGUAGES, redact, translatePrompt } from "@/features/overpay";
import { env } from "@/lib/env";

const TranslateRequestSchema = SummarizeRequestSchema.extend({ to: z.enum(LANGUAGES).default("en") });

export const POST = withPaywall(
  async (_req, { call, body }) => {
    const { text, redacted } = redact(body.text);
    const result = await getOverpayClient().infer({ callId: call.id, model: env().OVERPAY_MODEL, prompt: translatePrompt(text, body.to) });
    return { output: result.output, model: result.model, costCents: result.costCents, overpayOrderId: result.orderId, redacted };
  },
  { route: "translate", priceZat: env().PRICE_ZAT, schema: TranslateRequestSchema, description: "One translation" },
);

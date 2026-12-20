import { SummarizeRequestSchema, withPaywall, type PaywallHandler, type SummarizeRequest } from "@/features/paywall";
import { getOverpayClient, summaryPrompt } from "@/features/overpay";
import { env } from "@/lib/env";

/** One summary from Overpay. The paywall answers 502 on a throw or empty output and keeps the payment for a retry. */
const summarize: PaywallHandler<SummarizeRequest> = async (_req, { call, body }) => {
  const result = await getOverpayClient().infer({ callId: call.id, model: env().OVERPAY_MODEL, prompt: summaryPrompt(body.text) });
  return { output: result.output, model: result.model, costCents: result.costCents, overpayOrderId: result.orderId };
};

export const POST = withPaywall(summarize, {
  route: "summarize",
  priceZat: env().PRICE_ZAT,
  schema: SummarizeRequestSchema,
  description: "One summary",
});

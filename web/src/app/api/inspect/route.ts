import { inspect, InspectRequestSchema } from "@/features/inspect";
import { withPaywall } from "@/features/paywall";
import { env } from "@/lib/env";

/** A paid route with no AI behind it: the answer is computed here, so it needs no other service. */
export const POST = withPaywall(
  async (_req, { body }) => ({
    output: JSON.stringify(inspect(body.text, env().ZCASH_NETWORK), null, 2),
    model: "no AI model",
    costCents: 0,
  }),
  { route: "inspect", priceZat: env().PRICE_ZAT, schema: InspectRequestSchema, description: "What one Zcash address or payment link says" },
);

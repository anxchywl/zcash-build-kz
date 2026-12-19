import { z } from "zod";
import { env } from "@/lib/env";
import { FEE_HINT_ZAT, toZcashNetwork } from "./challenge";
import { SCHEME, X402_VERSION, ZcashNetworkSchema } from "./schema";

/** Where an agent reads the prices of a Zatoll API before it pays. */
export const PRICE_LIST_PATH = "/.well-known/zatoll.json";

const OfferSchema = z.object({
  method: z.literal("POST"),
  // one leading slash only: "//host" would name another server
  path: z.string().regex(/^\/(?!\/)[\w./-]+$/),
  description: z.string().max(200),
  priceZat: z.number().int().positive(),
  minConfirmations: z.number().int().min(0).max(10),
  /** JSON Schema of the request body */
  body: z.record(z.string(), z.unknown()),
});
export type Offer = z.infer<typeof OfferSchema>;

export const PriceListSchema = z.object({
  x402Version: z.literal(X402_VERSION),
  scheme: z.literal(SCHEME),
  network: ZcashNetworkSchema,
  /** network fee the payer adds to each price */
  feeHintZat: z.number().int().nonnegative(),
  paid: z.array(OfferSchema).max(100),
});
export type PriceList = z.infer<typeof PriceListSchema>;

/** Takes the route handlers themselves, so a listed price is always the price the route asks. */
export function priceList(routes: Array<{ offer: () => Offer }>): PriceList {
  return PriceListSchema.parse({
    x402Version: X402_VERSION,
    scheme: SCHEME,
    network: toZcashNetwork(env().ZCASH_NETWORK),
    feeHintZat: FEE_HINT_ZAT,
    paid: routes.map(({ offer }) => offer()),
  });
}

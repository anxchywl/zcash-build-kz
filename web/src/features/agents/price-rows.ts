import type { PriceList } from "@/features/paywall";
import { formatZec } from "@/lib/zcash/zatoshi";

export type PriceRow = {
  method: string;
  path: string;
  description: string;
  priceZat: number;
  /** the same price in the coin of the network: TAZ on testnet, ZEC on mainnet */
  price: string;
  minConfirmations: number;
};

export function priceRows(list: PriceList): PriceRow[] {
  const coin = list.network === "zcash-testnet" ? "TAZ" : "ZEC";
  return list.paid.map(({ method, path, description, priceZat, minConfirmations }) => ({
    method,
    path,
    description,
    priceZat,
    price: `${formatZec(priceZat)} ${coin}`,
    minConfirmations,
  }));
}

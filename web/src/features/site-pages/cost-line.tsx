import { groupDigits } from "@/components/ui";
import { listCalls } from "@/features/payments";
import { env } from "@/lib/env";
import { withSeed } from "@/lib/fixture-seed";
import { formatZec } from "@/lib/zcash/zatoshi";
import { breakEven, formatCents, formatUsd, REFERENCE_RATE } from "./break-even";
import styles from "./pages.module.css";

const ROUTE = "summarize";
// the store keeps at most this many, newest first
const CALLS = 200;

/** Price, model cost and break-even of one summary, from the orders this server placed. */
export async function CostLine({ priceZat }: { priceZat: number }) {
  const settings = env();
  const fixture = settings.CHAIN_SOURCE === "fixture" || settings.OVERPAY_SOURCE === "fixture";
  const testnet = settings.ZCASH_NETWORK === "test";
  const result = breakEven(withSeed(await listCalls({ limit: CALLS })), ROUTE, settings.ZCASH_NETWORK, priceZat);
  return (
    <section className={styles.section} aria-labelledby="break-even">
      <h2 id="break-even">What one call costs us</h2>
      <p>
        One summary costs {groupDigits(priceZat)} zat ({formatZec(priceZat)} {testnet ? "TAZ" : "ZEC"}).
        {testnet && " Testnet coins have no price, so the lines below read the same price in mainnet ZEC."}
      </p>
      {result.kind === "none" ? (
        <p>No served summary has a stored Overpay cost on this server yet, so only the price is shown.</p>
      ) : (
        <>
          <p>
            Overpay charged a median of {formatCents(result.costMicroCents)} for one summary, over the {result.orders}{" "}
            {result.orders === 1 ? "order" : "orders"} this server placed and stored.
            {fixture && " Fixture data: these orders are synthetic, not real Overpay charges."}
          </p>
          <p>
            One call pays for its model while 1 ZEC is worth more than {formatUsd(result.breakEvenCentsPerZec)}. At{" "}
            {REFERENCE_RATE.label}, one call earns {formatCents(result.marginMicroCents)} more than its model costs.
          </p>
        </>
      )}
    </section>
  );
}

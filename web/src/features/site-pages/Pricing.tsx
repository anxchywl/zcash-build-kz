import Link from "next/link";
import { groupDigits } from "@/components/ui";
import { PriceTable, priceRows } from "@/features/agents";
import { PRICE_LIST_PATH, type PriceList } from "@/features/paywall";
import { CostLine } from "./cost-line";
import styles from "./pages.module.css";

/** The same list the server publishes at /.well-known/zatoll.json, as a table for people. */
export function Pricing({ list }: { list: PriceList }) {
  const network = list.network === "zcash-testnet" ? "testnet" : "mainnet";
  const summary = list.paid.find((offer) => offer.path === "/api/summarize");
  const confirmations = list.paid.map((offer) => offer.minConfirmations);
  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1 id="prices">Price list</h1>
        <p className={styles.lead}>
          What this server sells on Zcash {network}, and what each call costs. Each call is paid once, in shielded coins.
        </p>
      </div>
      <PriceTable rows={priceRows(list)} />
      {confirmations.length > 0 && (
        <p className={styles.section}>
          Confirmations is how many blocks a payment needs before the call is served.{" "}
          {confirmations.includes(0) && "0 means it is served as soon as the payment is seen, before it is in a block. "}
          {network === "testnet" && "Testnet coins have no value, so this server does not wait for a block."}
        </p>
      )}
      {summary && <CostLine priceZat={summary.priceZat} />}
      <section className={styles.section} aria-label="For agents">
        <p>
          Add {groupDigits(list.feeHintZat)} zat of network fee to each price. Agents read the same list as JSON from{" "}
          <a href={PRICE_LIST_PATH} className={styles.mono}>{PRICE_LIST_PATH}</a>. To connect one, see{" "}
          <Link href="/agents">For agents</Link>.
        </p>
      </section>
    </main>
  );
}

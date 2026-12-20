import Link from "next/link";
import parts from "./parts.module.css";
import styles from "./try.module.css";

const FAUCET = "https://faucet.testnet.valargroup.dev";
const PAID_RECEIPT = "https://z402.anxchywl.dev/calls/fznxrgnvs5dh";

/** The way on for a visitor who cannot pay. Only for live testnet: fixture calls are paid by themselves. */
export function NoCoins() {
  return (
    <p className={`${parts.muted} ${styles.noCoins}`}>
      No testnet coins? Get some from the <a href={FAUCET}>faucet</a>, or <Link href={PAID_RECEIPT}>see a paid receipt</Link>.
    </p>
  );
}

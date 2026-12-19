// the leaf module, not the index: the index also exports the server-only chain client
import type { Network } from "@/lib/zcash/types";
import { formatZec } from "@/lib/zcash/zatoshi";
import styles from "./Amount.module.css";

/** Integer zatoshi in, ZEC out with the unit. Pass the network so testnet coins read TAZ, not ZEC. */
export function Amount({ zat, network = "main" }: { zat: number; network?: Network }) {
  return <span className={styles.amount}>{formatZec(zat)} {network === "test" ? "TAZ" : "ZEC"}</span>;
}

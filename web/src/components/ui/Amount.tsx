// the leaf module, not the index: the index also exports the server-only chain client
import { formatZec } from "@/lib/zcash/zatoshi";
import styles from "./Amount.module.css";

/** Integer zatoshi in, ZEC out with the unit. */
export function Amount({ zat }: { zat: number }) {
  return <span className={styles.amount}>{formatZec(zat)} ZEC</span>;
}

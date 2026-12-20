import Link from "next/link";
import { parseEvidence } from "@/features/audit";
// read at build time: the page shows the published evidence, never live operator data
import evidence from "../../../../docs/evidence.json";
import { countPayments, proofLine } from "./proof-count";
import styles from "./Landing.module.css";

export function Proof() {
  const { entries } = parseEvidence(evidence, "docs/evidence.json", "the landing page cannot count payments");
  if (entries.length === 0) return null;
  return (
    <p className={styles.proof}>
      {proofLine(countPayments(entries))} All fully shielded. <Link href="/evidence">See each transaction</Link>, or
      check them from web/ with <code>npm run audit:payments</code>. <Link href="/evidence#verify">Check it all with one
      command</Link>, and see <Link href="/evidence#privacy">what stays private and who is trusted</Link>.
    </p>
  );
}

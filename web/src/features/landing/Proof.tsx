import { parseEvidence } from "@/features/audit";
// read at build time: the page shows the published evidence, never live operator data
import evidence from "../../../../docs/evidence.json";
import { countPayments, EVIDENCE_URL, proofLine } from "./proof-count";
import styles from "./Landing.module.css";

export function Proof() {
  const { entries } = parseEvidence(evidence, "docs/evidence.json", "the landing page cannot count payments");
  if (entries.length === 0) return null;
  return (
    <p className={styles.proof}>
      {proofLine(countPayments(entries))} All fully shielded. <a href={EVIDENCE_URL}>See each transaction</a>, or
      check them from web/ with <code>npm run audit:payments</code>.
    </p>
  );
}

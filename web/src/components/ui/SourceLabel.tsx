"use client";

import styles from "./Status.module.css";
import { useChainStatus } from "./useChainStatus";

/** "Live, testnet" or "Live, mainnet", only when a synced zecd answers. */
export function SourceLabel() {
  const chain = useChainStatus();
  if (!chain?.ok || chain.source !== "zecd") return null;
  return (
    <span className={`${styles.status} ${styles.live}`}>
      <span className={styles.dot} aria-hidden />
      {chain.network === "main" ? "Live, mainnet" : "Live, testnet"}
    </span>
  );
}

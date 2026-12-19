"use client";

import styles from "./Status.module.css";
import { useChainStatus } from "./useChainStatus";

/** "Live, testnet" only when a synced zecd answers. Fixture data has its own banner on the page that shows it. */
export function SourceLabel() {
  const chain = useChainStatus();
  if (chain === null || (chain !== "unavailable" && chain.source !== "zecd")) return null;
  const live = chain !== "unavailable" && chain.ok;
  const network = chain !== "unavailable" && chain.network === "main" ? "mainnet" : "testnet";
  const text = chain === "unavailable" ? "Chain unavailable" : live ? `Live, ${network}` : `Syncing, ${network}`;
  return (
    <span className={`${styles.status} ${live ? styles.live : ""}`}>
      <span className={styles.dot} aria-hidden />
      {text}
    </span>
  );
}

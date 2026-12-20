"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadCall, loadSource, type ChainSource, type LoadedCall } from "./load";
import { Button, ErrorNote, FixtureBanner, ReceiptSkeleton } from "./parts";
import { ReceiptView } from "./ReceiptView";
import styles from "./receipt.module.css";

function SourceNote({ source }: { source: ChainSource }) {
  if (source === "unavailable") {
    return <p className={styles.source}>Data source unavailable, the health check did not answer</p>;
  }
  // live data needs no label; fixture data always has one
  return source.source === "fixture" ? <FixtureBanner /> : null;
}

export function Receipt({ id }: { id: string }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadedCall | null>(null);
  const [source, setSource] = useState<ChainSource | null>(null);

  useEffect(() => {
    let current = true;
    void loadCall(id).then((next) => current && setLoaded(next));
    void loadSource().then((next) => current && setSource(next));
    return () => {
      current = false;
    };
  }, [id, attempt]);

  function retry() {
    setLoaded(null);
    setSource(null);
    setAttempt((n) => n + 1);
  }

  // a receipt without its source label could pass fixture data off as a real payment
  const loading = loaded === null || (loaded.state === "ready" && source === null);

  return (
    <main className={styles.page}>
      <div className={styles.sourceSlot}>{source && <SourceNote source={source} />}</div>
      {loading && <ReceiptSkeleton />}
      {!loading && loaded.state === "ready" && <ReceiptView call={loaded.call} />}
      {loaded?.state === "unknown" && (
        <ErrorNote
          title="No call with this id"
          action={
            <Link href="/dashboard" prefetch={false} className={`${styles.button} ${styles.secondary}`}>
              Open the dashboard
            </Link>
          }
        >
          Check that the link is complete. A call id has 12 letters and digits.
        </ErrorNote>
      )}
      {loaded?.state === "failed" && (
        <ErrorNote
          title="The receipt did not load"
          action={
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          }
        >
          {loaded.reason === "chain"
            ? "The server cannot reach the Zcash chain right now. Wait a minute, then try again."
            : "The server did not answer. Check your connection, then try again."}
        </ErrorNote>
      )}
    </main>
  );
}

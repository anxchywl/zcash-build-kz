import Link from "next/link";
import { useEffect, useRef } from "react";
import type { PaidResponse } from "@/features/paywall";
import { Button } from "./parts";
import parts from "./parts.module.css";
import styles from "./try.module.css";

export function ResultPanel({ paid, onNew }: { paid: PaidResponse; onNew: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <section className={styles.result} aria-labelledby="result-heading">
      <h2 id="result-heading" ref={heading} tabIndex={-1}>
        Summary
      </h2>
      <p className={styles.output}>{paid.output}</p>
      <p className={parts.muted}>Written by {paid.model}</p>
      <div className={parts.actions}>
        <Link className={parts.primary} href={paid.receiptUrl}>
          Open the receipt
        </Link>
        <Button variant="secondary" onClick={onNew}>
          Summarize another text
        </Button>
      </div>
    </section>
  );
}

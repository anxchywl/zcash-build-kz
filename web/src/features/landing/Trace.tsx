"use client";

import { useState } from "react";
import { Button, CodeBlock } from "@/components/ui";
import { EXCHANGE_CODE, TRACE_LINES } from "./content";
import styles from "./Landing.module.css";

/** The real exchange, cut after the price until the reader asks for the payment and the retry. */
export function Trace() {
  const [open, setOpen] = useState(false);
  const lines = EXCHANGE_CODE.split("\n");
  const shown = open ? EXCHANGE_CODE : lines.slice(0, TRACE_LINES).join("\n");
  return (
    <div className={styles.code} id="trace">
      <CodeBlock code={shown} lang="http" title="HTTP" copyLabel="Copy the full exchange" copyValue={EXCHANGE_CODE} />
      <div className={styles.more}>
        <Button variant="secondary" aria-expanded={open} aria-controls="trace" onClick={() => setOpen(!open)}>
          {open ? "Show the first 12 lines" : "Show the full exchange"}
        </Button>
        {!open && <span className={styles.caption}>{lines.length - TRACE_LINES} more lines: the payment and the retry with the same call id</span>}
      </div>
    </div>
  );
}

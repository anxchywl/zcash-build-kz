"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./Mono.module.css";

type CopyState = "idle" | "copied" | "failed";
const MESSAGE: Record<CopyState, string> = { idle: "", copied: "Copied", failed: "Copy failed, select the text instead" };

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  const Icon = state === "copied" ? Check : Copy;
  return (
    <span className={styles.copyGroup}>
      <button type="button" className={styles.copy} aria-label={label} title={label} onClick={copy}>
        <Icon size={16} strokeWidth={1.5} aria-hidden />
      </button>
      <span role="status" className={styles.copyState}>{MESSAGE[state]}</span>
    </span>
  );
}

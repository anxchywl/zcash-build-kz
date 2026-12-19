"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import styles from "./Agents.module.css";

type CopyState = "idle" | "copied" | "failed";
const MESSAGE: Record<CopyState, string> = { idle: "", copied: "Copied", failed: "Copy failed, select the text instead" };

/** The one primary action of the page: the MCP config goes to the clipboard whole. */
export function CopyConfig({ value }: { value: string }) {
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

  return (
    <div className={styles.copyRow}>
      <Button onClick={copy}>Copy MCP config</Button>
      <span role="status" className={styles.caption}>{MESSAGE[state]}</span>
    </div>
  );
}

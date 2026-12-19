"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "./parts";
import styles from "./receipt.module.css";

export function CopyLink({ variant }: { variant: "primary" | "secondary" }) {
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  const Icon = result === "copied" ? Check : Copy;
  return (
    <div className={styles.actions}>
      <Button variant={variant} onClick={copy}>
        <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
        Copy receipt link
      </Button>
      <span role="status">
        {result === "copied" && "Link copied"}
        {result === "failed" && "The browser blocked copying. Copy the link from the address bar."}
      </span>
    </div>
  );
}

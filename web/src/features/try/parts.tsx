"use client";

import { AlertCircle, Check, Copy } from "lucide-react";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { formatZec } from "@/lib/zcash/zatoshi";
import type { Network } from "@/lib/zcash/types";
import styles from "./parts.module.css";
import { Announce, SwapLabel, useFlash } from "./swap-label";

// Plain stand-ins with the names and props of @/components/ui (ui-1). Swap the imports once it is on main.

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "text";
  pending?: boolean;
};

export function Button({ variant = "primary", pending = false, disabled, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={styles[variant]} disabled={disabled || pending} aria-busy={pending} {...rest}>
      {children}
    </button>
  );
}

export function Amount({ zat, network }: { zat: number; network: Network }) {
  return (
    <span className={styles.amount}>
      {formatZec(zat)} {network === "main" ? "ZEC" : "TAZ"}
    </span>
  );
}

/** Both ends, short enough for one line in the panel of a 320 px phone. */
const shorten = (value: string) => (value.length > 29 ? `${value.slice(0, 18)}...${value.slice(-8)}` : value);

/** Shows the value shortened and copies it whole. */
const COPY_ANNOUNCE = { idle: "", copied: "Copied the payment link.", failed: "Your browser blocked copying. Select the link above and copy it." };

export function Mono({ value, copyLabel }: { value: string; copyLabel: string }) {
  const [result, flash] = useFlash<"copied" | "failed">(2000);
  // after a blocked copy the link stays whole, so the reader can select it
  const [blocked, setBlocked] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      flash("copied");
    } catch {
      // the clipboard is blocked on plain http, for example a phone on the local network
      setBlocked(true);
      flash("failed");
    }
  }
  return (
    <div className={styles.mono}>
      <code
        onCopy={(event) => {
          event.preventDefault();
          event.clipboardData.setData("text/plain", value);
        }}
      >
        {blocked ? value : shorten(value)}
      </code>
      <Button variant="secondary" onClick={copy}>
        <SwapLabel
          shown={result}
          labels={{
            idle: (
              <>
                <Copy size={16} strokeWidth={1.5} aria-hidden />
                {copyLabel}
              </>
            ),
            copied: (
              <>
                <Check size={16} strokeWidth={1.5} aria-hidden />
                Copied
              </>
            ),
            failed: "Select the link to copy",
          }}
        />
      </Button>
      <Announce text={COPY_ANNOUNCE[result]} />
    </div>
  );
}

export function ErrorNote({ title, help, children }: { title: string; help: string; children?: ReactNode }) {
  return (
    <div role="alert" className={styles.error}>
      <AlertCircle size={20} strokeWidth={1.5} aria-hidden />
      <div>
        <p className={styles.errorTitle}>{title}</p>
        <p>{help}</p>
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </div>
  );
}

export function FixtureBanner() {
  return <p className={styles.banner}>Fixture data, no payment was made</p>;
}

export function PanelSkeleton({ label }: { label: string }) {
  return (
    <div className={styles.skeleton} role="status">
      <p className={styles.muted}>{label}</p>
      <div className={styles.bone} />
      <div className={styles.bone} />
      <div className={styles.boneBlock} />
    </div>
  );
}

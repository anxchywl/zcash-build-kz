"use client";

// Stand-ins with the names and props of @/components/ui from ui-1; swap the imports once it is merged.
import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { Check, Copy } from "lucide-react";
import type { PaymentStatus } from "@/features/payments";
import type { Stats } from "@/features/paywall";
// not the index: it also exports the server-only chain client
import { formatZec } from "@/lib/zcash/zatoshi";
import styles from "./parts.module.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "text";
  pending?: boolean;
};

export function Button({ variant = "primary", pending = false, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={styles[variant]} disabled={pending} aria-busy={pending} {...rest} />;
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string | null };

export function Field({ id, label, error, ...rest }: FieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...rest} />
      {error && (
        <p id={`${id}-error`} role="alert" className={styles.danger}>
          {error}
        </p>
      )}
    </div>
  );
}

export function Mono({ value, copyLabel }: { value: string; copyLabel?: string }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const short = value.length > 21 ? `${value.slice(0, 10)}...${value.slice(-8)}` : value;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
    setTimeout(() => setCopied(null), 2_000);
  }

  return (
    <span className={styles.mono}>
      <span title={value}>{short}</span>
      {copyLabel && (
        <button type="button" className={styles.icon} onClick={copy} aria-label={copyLabel} title={copyLabel}>
          {copied === "yes" ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
        </button>
      )}
      <span role="status" className={copied === "failed" ? styles.danger : styles.hidden}>
        {copied === "yes" ? "Copied" : copied === "failed" ? "Copy failed" : ""}
      </span>
    </span>
  );
}

export function Amount({ zat, network }: { zat: number; network: Stats["network"] }) {
  return (
    <span className={styles.amount}>
      {formatZec(zat)} {network === "main" ? "ZEC" : "TAZ"}
    </span>
  );
}

const STATUS_TEXT: Record<PaymentStatus, string> = {
  requested: "Requested",
  seen: "Seen",
  confirmed: "Confirmed",
  underpaid: "Underpaid",
  expired: "Expired",
};

export function Status({ status }: { status: PaymentStatus }) {
  return (
    <span className={styles.status} data-status={status}>
      {STATUS_TEXT[status]}
    </span>
  );
}

export function Skeleton({ label, lines }: { label: string; lines: number }) {
  return (
    <div role="status" className={styles.skeleton}>
      <span className={styles.hidden}>{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={styles.bar} />
      ))}
    </div>
  );
}

export function ErrorNote({ title, hint, onRetry }: { title: string; hint: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={styles.note}>
      <p>
        <strong className={styles.danger}>{title}</strong> {hint}
      </p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function FixtureBanner() {
  return <p className={styles.banner}>Fixture data, no payment was made</p>;
}

export function SourceLabel({ network }: { network: Stats["network"] }) {
  return (
    <span className={styles.status} data-status="confirmed">
      {network === "test" ? "Live, testnet" : "Live, mainnet"}
    </span>
  );
}

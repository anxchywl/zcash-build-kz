import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import type { Network } from "@/lib/zcash";
import { formatZec } from "@/lib/zcash/zatoshi";
import type { Tone } from "./describe";
import styles from "./receipt.module.css";

// Local stand-ins with the names from DESIGN.md until ui-1 lands in components/ui.

export function Button({ variant, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant: "primary" | "secondary" }) {
  return <button type="button" className={`${styles.button} ${styles[variant]}`} {...props} />;
}

export function Amount({ zat, network }: { zat: number; network: Network }) {
  return (
    <span className={styles.amount}>
      {formatZec(zat)} {network === "test" ? "TAZ" : "ZEC"}
    </span>
  );
}

/** One quiet badge: the state in words, its colour on the text and a hairline, never a fill. */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <p className={`${styles.badge} ${styles[tone]}`}>{children}</p>;
}

export function FixtureBanner() {
  return <p className={styles.banner}>Fixture data, no payment was made</p>;
}

export function ErrorNote({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <div className={styles.error} role="alert">
      <h1 className={styles.errorTitle}>
        <CircleAlert size={20} strokeWidth={1.5} aria-hidden="true" />
        {title}
      </h1>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ReceiptSkeleton() {
  return (
    <div role="status" className={styles.skeleton}>
      <span className={styles.srOnly}>Loading the receipt</span>
      {["40%", "65%", "100%", "100%", "100%"].map((width, i) => (
        <span key={i} className={styles.bone} style={{ width }} />
      ))}
    </div>
  );
}

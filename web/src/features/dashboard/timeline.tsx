import type { Payment, PaymentStatus } from "@/features/payments";
import styles from "./parts.module.css";

type TimelineProps = Pick<Payment, "seenAt" | "confirmedAt" | "height"> & {
  createdAt: number;
  servedAt: number | null;
  status: PaymentStatus;
};

/** Compact form of the ui-1 Timeline: only the steps that happened, in order, with seconds since the 402. */
export function Timeline({ createdAt, seenAt, confirmedAt, servedAt, status, height }: TimelineProps) {
  const steps = [
    { label: "seen", at: seenAt, note: "" },
    { label: "confirmed", at: confirmedAt, note: height === null ? "" : `, block ${height}` },
    { label: "served", at: servedAt, note: "" },
  ]
    .filter((step): step is { label: string; at: number; note: string } => step.at !== null)
    .sort((a, b) => a.at - b.at)
    .map((step) => ({ text: `${step.label} ${Math.max(0, step.at - createdAt)} s${step.note}`, failed: false }));

  const all = [{ text: "402 issued", failed: false }, ...steps];
  if (status === "underpaid" || status === "expired") all.push({ text: status, failed: true });

  return (
    <ol className={styles.timeline}>
      {all.map((step, i) => (
        <li key={step.text} data-state={step.failed ? "failed" : i === all.length - 1 ? "current" : "done"}>
          {step.text}
        </li>
      ))}
    </ol>
  );
}

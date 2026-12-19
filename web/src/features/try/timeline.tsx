import type { PaymentStatus } from "@/features/payments";
import styles from "./parts.module.css";

type TimelineProps = {
  /** unix seconds */
  createdAt: number;
  seenAt: number | null;
  confirmedAt: number | null;
  servedAt: number | null;
  status: PaymentStatus;
  height: number | null;
};

/** The life of one call, steps that happened in the order they happened, then the ones to come. */
export function Timeline({ createdAt, seenAt, confirmedAt, servedAt, status, height }: TimelineProps) {
  const steps = [
    { label: "seen", at: seenAt, note: "" },
    { label: "confirmed", at: confirmedAt, note: height ? `, block ${height}` : "" },
    { label: "served", at: servedAt, note: "" },
  ];
  const done = steps
    .filter((s): s is { label: string; at: number; note: string } => s.at !== null)
    .sort((a, b) => a.at - b.at)
    .map((s) => `${s.label} ${Math.max(0, s.at - createdAt)} s${s.note}`);
  const past = ["402 issued", ...done];
  const failed = status === "expired" || status === "underpaid";
  const future = failed ? [] : steps.filter((s) => s.at === null).map((s) => s.label);

  return (
    <div className={styles.timelineBox}>
      <ol className={styles.timeline} aria-label="Call timeline">
        {past.map((label, i) => (
          <li key={label} className={!failed && i === past.length - 1 ? styles.current : undefined}>
            {label}
          </li>
        ))}
        {failed && <li className={styles.failed}>{status}</li>}
        {future.map((label) => (
          <li key={label} className={styles.future}>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

import type { PaymentStatus } from "@/features/payments";
import styles from "./Status.module.css";

/** `served` is not a payment status: pass it when the call has `servedAt`. */
export type CallState = PaymentStatus | "served";

const LABEL: Record<CallState, string> = {
  requested: "Waiting for payment",
  seen: "Payment seen",
  confirmed: "Confirmed",
  served: "Served",
  underpaid: "Underpaid",
  expired: "Expired",
};

export function Status({ status }: { status: CallState }) {
  return (
    <span className={`${styles.status} ${styles[status]}`}>
      <span className={styles.dot} aria-hidden />
      {LABEL[status]}
    </span>
  );
}

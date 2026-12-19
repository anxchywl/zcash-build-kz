import type { PaymentStatus } from "@/features/payments";
import styles from "./receipt.module.css";

type Props = {
  createdAt: number;
  seenAt: number | null;
  confirmedAt: number | null;
  servedAt: number | null;
  status: PaymentStatus;
};

type Step = { label: string; state: "done" | "current" | "future" | "failed" };

function timelineSteps({ createdAt, seenAt, confirmedAt, servedAt, status }: Props): Step[] {
  const events = [
    { name: "seen", at: seenAt },
    { name: "served", at: servedAt },
    { name: "confirmed", at: confirmedAt },
  ];
  // a 0-conf call is served before its block is mined, so the order follows the clock
  const reached = events
    .flatMap((e) => (e.at === null ? [] : [{ ...e, at: e.at }]))
    .sort((a, b) => a.at - b.at)
    .map((e): Step => ({ label: `${e.name} ${Math.max(0, e.at - createdAt)} s`, state: "done" }));
  const steps: Step[] = [{ label: "402 issued", state: "done" }, ...reached];

  if (servedAt === null && status === "expired") return [...steps, { label: "expired, no payment arrived", state: "failed" }];
  if (servedAt === null && status === "underpaid") return [...steps, { label: "underpaid, not served", state: "failed" }];

  const future = events.filter((e) => e.at === null).map((e): Step => ({ label: e.name, state: "future" }));
  if (future.length > 0) steps[steps.length - 1].state = "current";
  return [...steps, ...future];
}

export function Timeline(props: Props) {
  return (
    <ol className={styles.timeline} aria-label="Call timeline">
      {timelineSteps(props).map(({ label, state }) => (
        <li key={label} className={styles[state]} aria-current={state === "current" ? "step" : undefined}>
          {label}
          {state === "future" && <span className={styles.srOnly}>, not yet</span>}
        </li>
      ))}
    </ol>
  );
}

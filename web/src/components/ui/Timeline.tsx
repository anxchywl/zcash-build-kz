"use client";

import { useEffect, useState } from "react";
import styles from "./Timeline.module.css";
import { timelineSteps, type TimelineCall } from "./timeline-steps";

/** `compact` is for table rows: no future steps and no failure reasons. `live` counts the seconds of the current step. */
export type TimelineProps = Omit<TimelineCall, "now"> & { compact?: boolean; live?: boolean };

/** Unix seconds, once a second while `on`. Null on the server, so the first render matches. */
function useNow(on: boolean): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return setNow(null);
    const tick = () => setNow(Date.now() / 1000);
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [on]);
  return now;
}

export function Timeline({ compact = false, live = false, ...call }: TimelineProps) {
  const now = useNow(live);
  const steps = timelineSteps({ ...call, now }).filter((step) => !compact || step.tone !== "future");
  const list = (
    <ol className={`${styles.steps} ${compact ? styles.compact : styles.full}`} aria-label="Call timeline">
      {steps.map((step) => (
        <li key={step.key} className={`${styles.step} ${styles[step.tone]}`} aria-current={step.tone === "current" ? "step" : undefined}>
          <span className={styles.label}>
            {step.label}
            {step.detail && !(compact && step.tone === "failed") && `, ${step.detail}`}
          </span>
          {step.tone === "future" && <span className={styles.hidden}>, not yet</span>}
        </li>
      ))}
    </ol>
  );
  // the container measures the panel, not the screen; in a table cell it would collapse the column
  return compact ? list : <div className={styles.container}>{list}</div>;
}

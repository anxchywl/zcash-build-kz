"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./Timeline.module.css";
import { formatElapsed } from "./format";
import { spokenElapsed, timelineSteps, type TimelineCall, type TimelineStep } from "./timeline-steps";

/** `compact` is for table rows: smaller, always vertical, no future steps, hints or failure reasons. `live` counts the seconds of the current step. */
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

/** What the step shows in mono, and what a screen reader hears for its state. */
function timing(step: TimelineStep): { shown?: string; spoken: string } {
  if (step.tone === "done") {
    if (step.at === undefined) return { spoken: "done" };
    const shown = formatElapsed(step.at);
    return { shown, spoken: `done in ${spokenElapsed(shown)}` };
  }
  if (step.tone === "current") {
    if (step.waiting === undefined) return { spoken: "in progress" };
    const shown = `waiting ${formatElapsed(step.waiting)}`;
    return { shown, spoken: `in progress, ${spokenElapsed(shown)}` };
  }
  return { spoken: step.tone === "failed" ? "stopped" : "not yet" };
}

function Node({ tone }: { tone: TimelineStep["tone"] }) {
  return (
    <span className={styles.node} aria-hidden="true">
      {tone === "done" && <Check size={12} strokeWidth={3} />}
      {tone === "failed" && <X size={12} strokeWidth={3} />}
    </span>
  );
}

export function Timeline({ compact = false, live = false, ...call }: TimelineProps) {
  const now = useNow(live);
  const steps = timelineSteps({ ...call, now }).filter((step) => !compact || step.tone !== "future");
  const list = (
    <ol className={`${styles.steps} ${compact ? styles.compact : styles.full}`} aria-label="Call timeline">
      {steps.map((step) => {
        const { shown, spoken } = timing(step);
        const detail = step.detail && !(compact && step.tone === "failed") ? step.detail : undefined;
        return (
          <li key={step.key} className={`${styles.step} ${styles[step.tone]}`} aria-current={step.tone === "current" ? "step" : undefined}>
            <Node tone={step.tone} />
            <span className={styles.body}>
              <span className={styles.head}>
                <span className={styles.label}>{step.label}</span>
                <span className={styles.hidden}>, {spoken}</span>
                {shown && (
                  <span className={styles.time} aria-hidden="true">
                    {shown}
                  </span>
                )}
              </span>
              {detail && (
                <span className={styles.detail}>
                  <span className={styles.hidden}>, </span>
                  {detail}
                </span>
              )}
              {step.hint && !compact && (
                <span className={styles.hint}>
                  <span className={styles.hidden}>. </span>
                  {step.hint}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
  // the container measures the panel, not the screen; in a table cell it would collapse the column
  return compact ? list : <div className={styles.container}>{list}</div>;
}

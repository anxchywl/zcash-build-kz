import styles from "./Timeline.module.css";
import { timelineSteps, type TimelineCall } from "./timeline-steps";

/** `compact` is for table rows: no future steps and no details. */
export type TimelineProps = TimelineCall & { compact?: boolean };

export function Timeline({ compact = false, ...call }: TimelineProps) {
  const steps = timelineSteps(call).filter((step) => !compact || step.tone !== "future");
  const list = (
    <ol className={`${styles.steps} ${compact ? styles.compact : styles.full}`} aria-label="Call timeline">
      {steps.map((step) => (
        <li key={step.key} className={`${styles.step} ${styles[step.tone]}`} aria-current={step.tone === "current" ? "step" : undefined}>
          <span>
            {step.label}
            {!compact && step.detail && `, ${step.detail}`}
            {step.tone === "future" && <span className={styles.hidden}>, not yet</span>}
          </span>
        </li>
      ))}
    </ol>
  );
  // the container measures the panel, not the screen; in a table cell it would collapse the column
  return compact ? list : <div className={styles.container}>{list}</div>;
}

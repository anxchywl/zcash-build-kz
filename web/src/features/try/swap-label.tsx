import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./swap-label.module.css";

/** A state that falls back to "idle" after a while, for feedback a button shows in its own label. */
export function useFlash<K extends string>(ms: number) {
  const [shown, setShown] = useState<K | "idle">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback(
    (next: K | "idle") => {
      clearTimeout(timer.current);
      setShown(next);
      if (next !== "idle") timer.current = setTimeout(() => setShown("idle"), ms);
    },
    [ms],
  );
  return [shown, flash] as const;
}

type SwapLabelProps<K extends string> = { shown: K; labels: Record<K, ReactNode> };

/**
 * Every label sits in the same cell, so the button keeps the width of the longest one and nothing
 * around it moves when the label changes. Only the shown label names the button.
 */
export function SwapLabel<K extends string>({ shown, labels }: SwapLabelProps<K>) {
  return (
    <span className={styles.stack}>
      {(Object.keys(labels) as K[]).map((key) => (
        <span key={key} className={styles.label} data-shown={key === shown} aria-hidden={key !== shown}>
          {labels[key]}
        </span>
      ))}
    </span>
  );
}

/** Says the change out loud. It sits outside the button, so the button's name stays its label. */
export function Announce({ text }: { text: string }) {
  return (
    <span role="status" className={styles.hidden}>
      {text}
    </span>
  );
}

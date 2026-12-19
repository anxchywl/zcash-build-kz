import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./Button";
import styles from "./ErrorNote.module.css";

export type ErrorNoteProps = {
  /** what happened */
  title: string;
  /** what to do */
  children?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  retryPending?: boolean;
};

export function ErrorNote({ title, children, onRetry, retryLabel = "Try again", retryPending }: ErrorNoteProps) {
  return (
    <div className={styles.note} role="alert">
      <p className={styles.title}>
        <CircleAlert size={20} strokeWidth={1.5} aria-hidden className={styles.icon} />
        {title}
      </p>
      {children && <div>{children}</div>}
      {onRetry && (
        <div>
          <Button variant="secondary" onClick={onRetry} pending={retryPending}>{retryLabel}</Button>
        </div>
      )}
    </div>
  );
}

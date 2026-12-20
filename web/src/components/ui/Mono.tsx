import { CopyButton } from "./CopyButton";
import { middleTruncate } from "./format";
import styles from "./Mono.module.css";

export type MonoProps = {
  value: string;
  /** shows a copy button that always copies the full value */
  copy?: boolean;
  copyLabel?: string;
  /** keeps the first 10 and last 8 characters */
  truncate?: boolean;
};

/** An id, address or flag in a line of text. Code goes into CodeBlock. */
export function Mono({ value, copy = false, copyLabel = "Copy", truncate = false }: MonoProps) {
  return (
    <span className={styles.inline}>
      <span className={truncate ? styles.truncated : styles.text} title={truncate ? value : undefined}>
        {truncate ? middleTruncate(value) : value}
      </span>
      {copy && <CopyButton value={value} label={copyLabel} />}
    </span>
  );
}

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
  /** a panel for code and long URIs; lines wrap with a hanging indent */
  block?: boolean;
  /** with `block`: long lines scroll inside the panel instead of wrapping */
  scroll?: boolean;
};

export function Mono({ value, copy = false, copyLabel = "Copy", truncate = false, block = false, scroll = false }: MonoProps) {
  const button = copy && <CopyButton value={value} label={copyLabel} />;
  if (block) {
    return (
      <div className={`${styles.block} ${scroll ? styles.scroll : ""}`}>
        <pre className={styles.pre} {...(scroll && { tabIndex: 0, role: "group", "aria-label": "Code" })}>
          <code>
            {value.split("\n").map((line, i) => (
              <span key={i} className={styles.line}>{line || " "}</span>
            ))}
          </code>
        </pre>
        {button}
      </div>
    );
  }
  return (
    <span className={styles.inline}>
      <span className={truncate ? styles.truncated : styles.text} title={truncate ? value : undefined}>
        {truncate ? middleTruncate(value) : value}
      </span>
      {button}
    </span>
  );
}

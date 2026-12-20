import { tokenizeLine, type CodeLang } from "./code-tokens";
import { CopyButton } from "./CopyButton";
import styles from "./CodeBlock.module.css";

type CodeBlockProps = {
  code: string;
  lang: CodeLang;
  /** the file name or the language, on the left of the header bar */
  title: string;
  /** says what the button copies, for example "Copy the route" */
  copyLabel: string;
  /** what the button copies when the block shows only a part */
  copyValue?: string;
};

/** Code under a slim header bar with a copy button. Long lines scroll inside the block. */
export function CodeBlock({ code, lang, title, copyLabel, copyValue = code }: CodeBlockProps) {
  return (
    <div className={styles.block}>
      <div className={styles.bar}>
        <span className={styles.title}>{title}</span>
        <CopyButton value={copyValue} label={copyLabel} text />
      </div>
      <pre className={styles.pre} tabIndex={0} role="group" aria-label={`Code, ${title}`}>
        <code>
          {code.split("\n").map((line, i) => (
            <span key={i} className={styles.line}>
              {line === "" ? " " : tokenizeLine(line, lang).map(({ text, kind }, at) => (
                <span key={at} className={kind && styles[kind]}>{text}</span>
              ))}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

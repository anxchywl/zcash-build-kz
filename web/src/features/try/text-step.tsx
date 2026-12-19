import { useId, useState, type ReactNode } from "react";
import { Button } from "./parts";
import { checkText, MAX_CHARS } from "./text";
import parts from "./parts.module.css";
import styles from "./try.module.css";

type TextStepProps = {
  text: string;
  onText: (text: string) => void;
  /** locked while a call is open, because the payment is tied to this exact text */
  locked?: boolean;
  /** shows what is missing before the field is touched */
  showMissing?: boolean;
  submitLabel?: string;
  pending?: boolean;
  onSubmit?: (text: string) => void;
  children?: ReactNode;
};

export function TextStep({ text, onText, locked = false, showMissing = false, submitLabel, pending = false, onSubmit, children }: TextStepProps) {
  const id = useId();
  const [checked, setChecked] = useState(false);
  const missing = (checked || showMissing) && !locked ? checkText(text) : null;

  return (
    <form
      className={styles.textStep}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (!pending && !checkText(text)) onSubmit?.(text);
      }}
    >
      <label htmlFor={id}>Text to summarize</label>
      <textarea
        id={id}
        rows={locked ? 6 : 10}
        value={text}
        readOnly={locked || pending}
        onChange={(e) => onText(e.target.value)}
        onBlur={() => setChecked(true)}
        aria-invalid={missing !== null}
        aria-describedby={`${id}-count ${id}-error`}
      />
      <div className={styles.fieldFoot}>
        <p id={`${id}-count`} className={parts.muted}>
          {text.trim().length} of {MAX_CHARS} characters
        </p>
        {!locked && text && (
          <Button variant="text" disabled={pending} onClick={() => onText("")}>
            Clear text
          </Button>
        )}
      </div>
      <p id={`${id}-error`} role="alert" className={styles.fieldError}>
        {missing}
      </p>
      {children}
      {onSubmit && (
        <Button type="submit" pending={pending}>
          {submitLabel}
        </Button>
      )}
    </form>
  );
}

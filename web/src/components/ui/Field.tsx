"use client";

import { useId, useState, type HTMLInputTypeAttribute, type ReactNode } from "react";
import styles from "./Field.module.css";

export type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** runs on blur, then on every change while its error shows; returns the message or null */
  validate?: (value: string) => string | null;
  /** an error from outside, such as a failed submit; wins over `validate` */
  error?: string | null;
  /** help or a character counter under the control */
  hint?: ReactNode;
  multiline?: boolean;
  rows?: number;
  type?: HTMLInputTypeAttribute;
  id?: string;
  name?: string;
  placeholder?: string;
  autoComplete?: string;
  spellCheck?: boolean;
  disabled?: boolean;
};

export function Field(props: FieldProps) {
  const { label, value, onChange, validate, error, hint, multiline = false, rows = 8, type = "text", id, ...rest } = props;
  const autoId = useId();
  const [blurError, setBlurError] = useState<string | null>(null);
  const inputId = id ?? autoId;
  const shown = error ?? blurError;
  const describedBy = [shown ? `${inputId}-error` : "", hint ? `${inputId}-hint` : ""].filter(Boolean).join(" ");

  function handleChange(next: string) {
    onChange(next);
    if (blurError) setBlurError(validate?.(next) ?? null);
  }
  const control = {
    ...rest,
    id: inputId,
    value,
    className: styles.control,
    "aria-invalid": shown ? true : undefined,
    "aria-describedby": describedBy || undefined,
    onBlur: () => setBlurError(validate?.(value) ?? null),
  };

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>{label}</label>
      {multiline ? (
        <textarea {...control} rows={rows} onChange={(e) => handleChange(e.target.value)} />
      ) : (
        <input {...control} type={type} onChange={(e) => handleChange(e.target.value)} />
      )}
      {shown && <p id={`${inputId}-error`} className={styles.error} role="alert">{shown}</p>}
      {hint && <div id={`${inputId}-hint`} className={styles.hint}>{hint}</div>}
    </div>
  );
}

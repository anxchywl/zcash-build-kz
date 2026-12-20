"use client";

import { AlertCircle, Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./CopyButton.module.css";

const FACES = [
  { state: "idle", text: "Copy", Icon: Copy },
  { state: "copied", text: "Copied", Icon: Check },
  { state: "failed", text: "Copy failed", Icon: AlertCircle },
] as const;
type CopyState = (typeof FACES)[number]["state"];

const SPOKEN: Record<CopyState, string> = { idle: "", copied: "Copied", failed: "Copy failed, select the text instead" };
const SHOW_MS = 2_000;

type CopyButtonProps = {
  value: string;
  /** the name of the button, for example "Copy call id" */
  label: string;
  /** shows the word next to the icon */
  text?: boolean;
};

/** The button itself says that it copied. All faces lie in one grid cell, so its width never changes. */
export function CopyButton({ value, label, text = false }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), SHOW_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <span className={styles.group}>
      <button type="button" className={styles.button} aria-label={label} title={SPOKEN[state] || label} data-state={state} onClick={copy}>
        {FACES.map((face) => (
          <span key={face.state} className={styles.face} data-face={face.state} aria-hidden>
            <face.Icon size={16} strokeWidth={1.5} />
            {text && face.text}
          </span>
        ))}
      </button>
      <span role="status" className={styles.spoken}>{SPOKEN[state]}</span>
    </span>
  );
}

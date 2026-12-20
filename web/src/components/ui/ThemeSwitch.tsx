"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { pickTheme, readTheme, watchTheme } from "./theme";
import styles from "./ThemeSwitch.module.css";

/** Shows the theme it switches to. The page colors come from data-theme, so the icons need no JavaScript to be right. */
export function ThemeSwitch() {
  const theme = useSyncExternalStore(watchTheme, readTheme, () => null);
  const next = theme === "dark" ? "light" : "dark";
  const label = theme === null ? "Switch the theme" : `Switch to ${next} theme`;
  return (
    <button type="button" className={styles.button} aria-label={label} title={label} onClick={() => pickTheme(next)}>
      <Moon size={20} strokeWidth={1.5} className={styles.moon} aria-hidden />
      <Sun size={20} strokeWidth={1.5} className={styles.sun} aria-hidden />
    </button>
  );
}

export type Theme = "light" | "dark";

const KEY = "zatoll-theme";

/** Runs before the first paint, so a stored theme never flashes. The system decides until somebody picks. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;

/** The pick of this page, for a browser that blocks storage: there it lasts until the page closes. */
let picked: Theme | null = null;

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return picked;
  }
}

export const readTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function pickTheme(theme: Theme) {
  picked = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // storage is blocked, the pick above has to do
  }
  const apply = () => {
    document.documentElement.dataset.theme = theme;
  };
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !("startViewTransition" in document)) apply();
  // a fade of the whole page: what looks the same in both themes, such as the QR code, does not change at all
  else document.startViewTransition(apply);
}

/** Follows the system until somebody picks a theme, and a pick made in another tab. */
export function watchTheme(onChange: () => void): () => void {
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const sync = () => {
    const stored = storedTheme();
    document.documentElement.dataset.theme = stored ?? (system.matches ? "dark" : "light");
  };
  const onSystem = () => {
    if (storedTheme() === null) sync();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) sync();
  };
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  system.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  // Next renders a "not found" answer in the browser, where the inline script does not run
  if (!document.documentElement.dataset.theme) sync();
  return () => {
    observer.disconnect();
    system.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
}

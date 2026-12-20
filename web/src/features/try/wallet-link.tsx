import { ExternalLink } from "lucide-react";
import { useEffect, useRef } from "react";
import parts from "./parts.module.css";
import { Announce, SwapLabel, useFlash } from "./swap-label";
import styles from "./wallet.module.css";

/** How long a wallet gets to take the page's focus before the link says none opened. */
export const HANDOFF_MS = 1500;

/**
 * The `zcash:` link. A phone sees it gold and above the code (it cannot scan its own screen); a computer
 * sees it plain and below the code, because most computers have no wallet and the browser has no answer.
 */
export function WalletLink({ uri }: { uri: string }) {
  const [shown, flash] = useFlash<"missing">(4000);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    // a wallet that opens takes the focus or hides the page, so the link must not say none opened
    const handled = () => clearTimeout(timer.current);
    const onVisibility = () => document.hidden && handled();
    window.addEventListener("blur", handled);
    window.addEventListener("pagehide", handled);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      handled();
      window.removeEventListener("blur", handled);
      window.removeEventListener("pagehide", handled);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  function watch() {
    clearTimeout(timer.current);
    flash("idle");
    timer.current = setTimeout(() => document.hasFocus() && !document.hidden && flash("missing"), HANDOFF_MS);
  }

  return (
    <>
      <a className={`${parts.secondary} ${styles.link}`} href={uri} onClick={watch}>
        <SwapLabel
          shown={shown}
          labels={{
            idle: (
              <>
                Open in wallet
                <ExternalLink size={16} strokeWidth={1.5} aria-hidden />
              </>
            ),
            missing: "No wallet found, scan the code",
          }}
        />
      </a>
      <p className={`${parts.muted} ${styles.hint}`}>
        Opens a Zcash wallet on this computer, if you have one. Otherwise scan the code with your phone.
      </p>
      <Announce text={shown === "missing" ? "No Zcash wallet opened. Scan the code with your phone, or copy the payment link." : ""} />
    </>
  );
}

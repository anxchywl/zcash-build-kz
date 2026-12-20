import Link from "next/link";
import styles from "./SiteFooter.module.css";

export const REPO_URL = "https://github.com/anxchywl/zcash-build-kz";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <p className={styles.name}>Zatoll</p>
        <p>Shielded pay per call for any API, on Zcash. Built for Zcash Build Weekend Kazakhstan 2026. MIT license.</p>
      </div>
      <nav aria-label="Footer" className={styles.nav}>
        <div className={styles.group}>
          <p className={styles.heading}>Use it</p>
          <Link href="/try">Try a paid call</Link>
          <Link href="/pricing">Price list</Link>
          <Link href="/agents">For agents</Link>
        </div>
        <div className={styles.group}>
          <p className={styles.heading}>Check it</p>
          <Link href="/evidence">Payment evidence</Link>
          <Link href="/evidence#verify">Check it with one command</Link>
        </div>
        <div className={styles.group}>
          <p className={styles.heading}>Run it</p>
          <Link href="/setup">Testnet setup</Link>
          <a href={REPO_URL} target="_blank" rel="noopener">
            Source code
            <span className={styles.srOnly}>(opens GitHub)</span>
          </a>
        </div>
      </nav>
    </footer>
  );
}

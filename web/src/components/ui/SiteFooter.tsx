import Link from "next/link";
import styles from "./SiteFooter.module.css";

export const REPO_URL = "https://github.com/anxchywl/zcash-build-kz";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <nav aria-label="Footer" className={styles.nav}>
        <a href={REPO_URL} target="_blank" rel="noopener">
          Source code <span className={styles.hint}>(opens GitHub)</span>
        </a>
        <Link href="/setup">Testnet setup</Link>
        <Link href="/evidence">Payment evidence</Link>
        <Link href="/pricing">Price list</Link>
      </nav>
      <p>Zatoll was called z402 while we built it, so the web address keeps that name. The repository is zcash-build-kz.</p>
    </footer>
  );
}

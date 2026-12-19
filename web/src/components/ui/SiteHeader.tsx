"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SourceLabel } from "./SourceLabel";
import styles from "./SiteHeader.module.css";

const LINKS = [
  { href: "/try", label: "Try it" },
  { href: "/agents", label: "For agents" },
  { href: "/dashboard", label: "Dashboard" },
];

/** These pages name their data source next to the data, so the header does not repeat it. */
const OWN_LABEL = ["/try", "/dashboard", "/calls/"];

export function SiteHeader() {
  const pathname = usePathname();
  const current = (href: string) => (pathname === href ? "page" : undefined);
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.name} aria-current={current("/")}>Zatoll</Link>
      <nav className={styles.nav} aria-label="Main">
        {LINKS.map(({ href, label }) => (
          <Link key={href} href={href} className={styles.link} aria-current={current(href)}>{label}</Link>
        ))}
      </nav>
      {!OWN_LABEL.some((path) => pathname.startsWith(path)) && (
        <span className={styles.source}>
          <SourceLabel />
        </span>
      )}
    </header>
  );
}

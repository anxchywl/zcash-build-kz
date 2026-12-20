"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitch } from "./ThemeSwitch";
import styles from "./SiteHeader.module.css";

const LINKS = [
  { href: "/try", label: "Try a paid call" },
  { href: "/agents", label: "For agents" },
  { href: "/dashboard", label: "Dashboard" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const current = (href: string) => (pathname === href ? "page" : undefined);
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.name} aria-current={current("/")}>Zatoll</Link>
        <nav className={styles.nav} aria-label="Main">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className={styles.link} aria-current={current(href)}>{label}</Link>
          ))}
        </nav>
        <ThemeSwitch />
      </div>
    </header>
  );
}

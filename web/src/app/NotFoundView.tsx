import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import styles from "./not-found.module.css";

type Props = { title: string; children: ReactNode; href: string; action: string };

/** Body of a 404 answer; the site header comes from the root layout. */
export function NotFoundView({ title, children, href, action }: Props) {
  return (
    <main className={styles.main}>
      <h1>{title}</h1>
      <p>{children}</p>
      <div>
        <Button href={href} variant="secondary">{action}</Button>
      </div>
    </main>
  );
}

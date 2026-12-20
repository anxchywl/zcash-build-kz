import Link from "next/link";
import type { CallPublic } from "@/features/payments";
import { Details } from "./Details";
import { DisclosureTable } from "./DisclosureTable";
import { Summary } from "./Summary";
import styles from "./receipt.module.css";

function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.footerText}>
        Check the payments yourself: <code className={styles.code}>npm run audit:payments</code> in the repository
        looks up the recorded transactions on a public block explorer and checks that each is mined and fully shielded.
      </p>
      <nav aria-label="Receipt" className={styles.footerLinks}>
        <Link href="/try" prefetch={false} className={styles.link}>
          Try a paid call
        </Link>
        <Link href="/" prefetch={false} className={styles.link}>
          Back to the start
        </Link>
      </nav>
    </footer>
  );
}

export function ReceiptView({ call }: { call: CallPublic }) {
  return (
    <article className={styles.receipt}>
      <Summary call={call} />
      <Details call={call} />
      <p className={styles.note}>
        This page is public to anyone with the call id, so it leaves out the payment address, the memo and the
        transaction id. Showing them would republish what the viewing key protects.
        {call.payment.seenAt !== null && " The payer has the transaction id in their own wallet."}
      </p>
      <DisclosureTable route={call.route} />
      <Footer />
    </article>
  );
}

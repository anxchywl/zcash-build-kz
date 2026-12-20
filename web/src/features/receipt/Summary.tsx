import Link from "next/link";
import { Mono, Timeline } from "@/components/ui";
import type { CallPublic } from "@/features/payments";
import { CopyLink } from "./CopyLink";
import { describeOutcome, nextStep, networkName } from "./describe";
import { Amount, Badge } from "./parts";
import styles from "./receipt.module.css";

export function Summary({ call }: { call: CallPublic }) {
  const { payment } = call;
  const outcome = describeOutcome(call);
  const next = nextStep(call);
  const paid = payment.paidZat > 0;

  return (
    <header className={styles.summary}>
      <div className={styles.summaryTop}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Call receipt</h1>
          <p className={styles.callId}>
            <span className={styles.callIdLabel}>Call id</span>
            <Mono value={call.id} copy copyLabel="Copy call id" />
          </p>
        </div>
        <Badge tone={outcome.tone}>{outcome.label}</Badge>
      </div>
      <div className={styles.headline}>
        <p className={styles.headlineLabel}>{paid ? "Amount paid" : "Price"}</p>
        <p className={styles.bigAmount}>
          <Amount zat={paid ? payment.paidZat : call.amountZat} network={call.network} />
        </p>
        <p className={styles.headlineMeta}>
          {networkName(call.network)}, route <span className={styles.mono}>{call.route}</span>
        </p>
      </div>
      <p className={styles.detail}>{outcome.detail}</p>
      <div className={styles.timeline}>
        <Timeline
          createdAt={call.createdAt}
          seenAt={payment.seenAt}
          confirmedAt={payment.confirmedAt}
          servedAt={call.servedAt}
          status={payment.status}
          minConfirmations={call.minConfirmations}
        />
      </div>
      <div className={styles.actions}>
        {next && (
          <Link href={next.href} prefetch={false} className={`${styles.button} ${styles.primary}`}>
            {next.label}
          </Link>
        )}
        <CopyLink />
      </div>
    </header>
  );
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Timeline } from "@/components/ui";
import type { CallPublic } from "@/features/payments";
import { CopyLink } from "./CopyLink";
import { describeConfirmed, describeOutcome, formatCost, formatTime, nextStep } from "./describe";
import { DisclosureTable } from "./DisclosureTable";
import { Amount, Status } from "./parts";
import styles from "./receipt.module.css";

function Paid({ call: { amountZat, network, payment } }: { call: CallPublic }) {
  const diff = payment.paidZat - amountZat;
  if (payment.paidZat === 0) return <>Nothing received</>;
  return (
    <>
      <Amount zat={payment.paidZat} network={network} />
      {diff !== 0 && (
        <span className={diff > 0 ? styles.remark : styles.remarkDanger}>
          {diff > 0 ? "Overpaid by " : "Underpaid, missing "}
          <Amount zat={Math.abs(diff)} network={network} />
        </span>
      )}
    </>
  );
}

export function ReceiptView({ call }: { call: CallPublic }) {
  const { payment, result } = call;
  const outcome = describeOutcome(call);
  const next = nextStep(call);
  const facts: [string, ReactNode][] = [
    ["Price", <Amount key="price" zat={call.amountZat} network={call.network} />],
    ["Paid", <Paid key="paid" call={call} />],
    ["Confirmed", describeConfirmed(call)],
    ["Network", call.network === "test" ? "Zcash testnet" : "Zcash mainnet"],
    ["API route", call.route],
    ["Issued", formatTime(call.createdAt)],
    ["Expiry", formatTime(call.expiresAt)],
    ["Served", call.servedAt === null ? "Not served" : formatTime(call.servedAt)],
    ["Model", result?.model ?? "Not run"],
    ["AI cost", result ? formatCost(result.costCents) : "None"],
  ];

  return (
    <article className={styles.receipt}>
      <header className={styles.summary}>
        <h1 className={styles.title}>Call receipt</h1>
        <p className={styles.callId}>{call.id}</p>
        <p className={styles.outcome}>
          <Status tone={outcome.tone}>{outcome.label}</Status>
        </p>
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
          <CopyLink variant={next ? "secondary" : "primary"} />
        </div>
      </header>
      <section aria-labelledby="facts">
        <h2 id="facts" className={styles.heading}>
          Payment and result
        </h2>
        <dl className={styles.facts}>
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.note}>
          This page is public to anyone with the call id, so it leaves out the payment address, the memo and the
          transaction id. Showing them would republish what the viewing key protects.
          {payment.seenAt !== null && " The payer has the transaction id in their own wallet."}
        </p>
      </section>
      <DisclosureTable />
    </article>
  );
}

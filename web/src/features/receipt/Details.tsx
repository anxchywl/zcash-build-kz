import type { ReactNode } from "react";
import type { CallPublic } from "@/features/payments";
import { describeConfirmed, formatCost, formatTime, networkName } from "./describe";
import { Amount } from "./parts";
import styles from "./receipt.module.css";

type Group = { id: string; title: string; rows: [string, ReactNode][]; after?: ReactNode };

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

// The public call carries no model output, so the receipt can only say where the text went.
function ResultNote({ call }: { call: CallPublic }) {
  if (call.servedAt === null) {
    const { status } = call.payment;
    const note =
      status === "expired"
        ? "No result. The request expired before it was paid."
        : status === "seen" || status === "confirmed"
          ? "No result yet. The payment is kept, and the payer can retry the call with no second payment."
          : "No result yet. The API runs the call once it is paid.";
    return <p className={styles.resultNote}>{note}</p>;
  }
  return (
    <p className={styles.resultNote}>
      The result text is not on this public receipt. The payer got it in the API response. The server keeps its own
      copy for a limited time, then deletes it.
    </p>
  );
}

export function Details({ call }: { call: CallPublic }) {
  const { result } = call;
  const groups: Group[] = [
    {
      id: "payment",
      title: "Payment",
      rows: [
        ["Price", <Amount key="price" zat={call.amountZat} network={call.network} />],
        ["Paid", <Paid key="paid" call={call} />],
        ["Confirmed", describeConfirmed(call)],
        ["Network", networkName(call.network)],
      ],
    },
    {
      id: "timing",
      title: "Timing",
      rows: [
        ["Issued", formatTime(call.createdAt)],
        ["Expiry", formatTime(call.expiresAt)],
        ["Served", call.servedAt === null ? "Not served" : formatTime(call.servedAt)],
      ],
    },
    {
      id: "result",
      title: "Result",
      rows: [
        ["API route", <span key="route" className={styles.mono}>{call.route}</span>],
        ["Model", result?.model ?? "Not run"],
        ["AI cost", result ? formatCost(result.costCents) : "None"],
      ],
      after: <ResultNote call={call} />,
    },
  ];

  return (
    <div className={styles.groups}>
      {groups.map(({ id, title, rows, after }) => (
        <section key={id} aria-labelledby={id} className={styles.group}>
          <h2 id={id} className={styles.groupHeading}>
            {title}
          </h2>
          <dl className={styles.facts}>
            {rows.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {after}
        </section>
      ))}
    </div>
  );
}

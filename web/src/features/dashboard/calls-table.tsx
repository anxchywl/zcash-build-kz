import Link from "next/link";
import { Timeline } from "@/components/ui";
import type { CallOperator } from "@/features/payments";
import type { CallsList } from "@/features/paywall";
import { formatCents, formatDate, formatTime, marginCents } from "./format";
import { Amount, ErrorNote, Mono, Skeleton, Status } from "./parts";
import type { Panel } from "./use-polled";
import styles from "./dashboard.module.css";

export const CALLS_LIMIT = 50;

type Props = Panel<CallsList> & { retry: () => void; rate: number | null; sourceUnknown: boolean };

export function CallsTable({ data, error, retry, rate, sourceUnknown }: Props) {
  const calls = data?.calls;
  return (
    <section aria-labelledby="calls-heading" className={styles.section}>
      <h2 id="calls-heading">Calls</h2>
      {error && (
        <ErrorNote
          title={data ? "Calls could not be refreshed." : "Calls could not be loaded."}
          hint={error}
          onRetry={retry}
        />
      )}
      {!calls && !error && <Skeleton label="Loading calls" lines={5} />}
      {calls?.length === 0 && (
        <div className={styles.empty}>
          <p>No calls yet. Pay for one and it shows up here.</p>
          <Link href="/try" className={styles.primaryLink}>
            Try a paid call
          </Link>
        </div>
      )}
      {calls && calls.length > 0 && sourceUnknown && (
        <p role="status" className={styles.unknown}>
          Source unknown, totals did not load
        </p>
      )}
      {calls && calls.length > 0 && <Rows calls={calls} rate={rate} />}
      {calls && calls.length >= CALLS_LIMIT && (
        <p className={styles.muted}>Showing the latest {CALLS_LIMIT} calls.</p>
      )}
    </section>
  );
}

// Explicit roles: the phone layout changes display, which drops the native table semantics.
function Rows({ calls, rate }: { calls: CallOperator[]; rate: number | null }) {
  return (
    <table role="table" aria-labelledby="calls-heading" className={styles.table}>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader">Time</th>
          <th role="columnheader">Status</th>
          <th role="columnheader" className={styles.number}>Amount</th>
          <th role="columnheader" className={styles.number}>AI cost</th>
          <th role="columnheader" className={styles.number}>Margin</th>
          <th role="columnheader">Timeline</th>
          <th role="columnheader">Txid</th>
          <th role="columnheader">Receipt</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {calls.map((call) => (
          <Row key={call.id} call={call} rate={rate} />
        ))}
      </tbody>
    </table>
  );
}

function Row({ call, rate }: { call: CallOperator; rate: number | null }) {
  const { payment, result } = call;
  const margin = result && marginCents(call.amountZat, result.costCents, rate);
  return (
    <tr role="row" data-testid="call-row">
      <td role="cell" data-label="Time">
        <time dateTime={new Date(call.createdAt * 1000).toISOString()} title={formatDate(call.createdAt)}>
          {formatTime(call.createdAt)}
        </time>
      </td>
      <td role="cell" data-label="Status">
        <span>
          <Status status={payment.status} />
          {payment.late && <small>paid late</small>}
        </span>
      </td>
      <td role="cell" data-label="Amount" className={styles.number}>
        <span>
          <Amount zat={call.amountZat} network={call.network} />
          {payment.paidZat > 0 && payment.paidZat !== call.amountZat && (
            <small>
              paid <Amount zat={payment.paidZat} network={call.network} />
            </small>
          )}
        </span>
      </td>
      <td role="cell" data-label="AI cost" className={styles.number}>
        {result ? formatCents(result.costCents) : <span className={styles.muted}>none</span>}
      </td>
      <td role="cell" data-label="Margin" className={styles.number}>
        {result ? (
          <span>
            {margin === null ? "no rate yet" : formatCents(margin)}
            {call.network === "test" && <small>testnet, nominal</small>}
          </span>
        ) : (
          <span className={styles.muted}>none</span>
        )}
      </td>
      <td role="cell" data-label="Timeline">
        <Timeline
          compact
          createdAt={call.createdAt}
          seenAt={payment.seenAt}
          confirmedAt={payment.confirmedAt}
          servedAt={call.servedAt}
          status={payment.status}
          minConfirmations={call.minConfirmations}
          height={payment.height}
        />
      </td>
      <td role="cell" data-label="Txid">
        {payment.txids.length === 0 ? (
          <span className={styles.muted}>none</span>
        ) : (
          <span>
            {payment.txids.map((txid) => (
              <Mono key={txid} value={txid} copyLabel={`Copy txid of call ${call.id}`} />
            ))}
          </span>
        )}
      </td>
      <td role="cell" data-label="Receipt">
        <Link href={`/calls/${call.id}`} prefetch={false} className={styles.link} aria-label={`Open receipt for call ${call.id}`}>
          Open
        </Link>
      </td>
    </tr>
  );
}

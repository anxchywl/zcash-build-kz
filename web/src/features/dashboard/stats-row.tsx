import type { Stats } from "@/features/paywall";
import { formatCents, formatDate, formatTime, marginCents, topupRate } from "./format";
import { Amount, ErrorNote, Mono, Skeleton } from "./parts";
import type { Panel } from "./use-polled";
import styles from "./dashboard.module.css";

export function StatsRow({ data, error, retry }: Panel<Stats> & { retry: () => void }) {
  return (
    <section aria-label="Totals" className={styles.section}>
      {error && (
        <ErrorNote
          title={data ? "Totals could not be refreshed." : "Totals could not be loaded."}
          hint={error}
          onRetry={retry}
        />
      )}
      {data ? <Totals stats={data} /> : !error && <Skeleton label="Loading totals" lines={2} />}
    </section>
  );
}

function Totals({ stats }: { stats: Stats }) {
  const testnet = stats.network === "test";
  const rate = topupRate(stats.lastTopup);
  const margin = marginCents(stats.earnedZat, stats.aiCostCents, rate);
  const topup = stats.lastTopup;
  return (
    <>
      <dl className={styles.stats}>
        <div>
          <dt>{testnet ? "Earned (testnet)" : "Earned"}</dt>
          <dd>
            <Amount zat={stats.earnedZat} network={stats.network} />
          </dd>
        </div>
        <div>
          <dt>Served calls</dt>
          <dd>{stats.callsServed.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>AI cost</dt>
          <dd>{formatCents(stats.aiCostCents)}</dd>
        </div>
        <div>
          <dt>{testnet ? "Margin (testnet, nominal)" : "Margin"}</dt>
          <dd>{margin === null ? "no rate yet" : formatCents(margin)}</dd>
        </div>
        <div>
          <dt>Overpay balance</dt>
          <dd>{stats.overpayBalanceCents === null ? "unavailable" : formatCents(stats.overpayBalanceCents)}</dd>
        </div>
      </dl>
      {topup ? (
        <div className={styles.topup}>
          <span>
            Last top-up {formatCents(topup.amountCents)} for <Amount zat={topup.amountZat} network={topup.network} />,{" "}
            <time dateTime={new Date(topup.at * 1000).toISOString()} title={formatDate(topup.at)}>
              {formatTime(topup.at)}
            </time>
          </span>
          <Mono value={topup.txid} copyLabel="Copy top-up txid" />
        </div>
      ) : (
        <p className={styles.muted}>No top-up yet</p>
      )}
      <p className={styles.muted}>
        {rate === null
          ? "Margin needs a ZEC rate, which comes from the first top-up."
          : `Margin counts ZEC at the rate of the last top-up, ${formatCents(rate * 100_000_000)} per ZEC.`}
      </p>
    </>
  );
}

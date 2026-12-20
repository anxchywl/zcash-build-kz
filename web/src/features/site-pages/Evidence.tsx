import { groupDigits, middleTruncate } from "@/components/ui";
import { parseEvidence } from "@/features/audit";
// read at build time: the page shows the published evidence, never live operator data
import evidence from "../../../../docs/evidence.json";
import { evidenceRows } from "./evidence-rows";
import { JudgeCheck } from "./judge-check";
import { PrivacyTrust } from "./privacy-trust";
import { RefusalChecks } from "./refusal-checks";
import { refusalProbes } from "./refusal-probes";
import styles from "./pages.module.css";

const COLUMNS = ["Payment", "Served or recorded", "Amount", "Block", "Transaction", "Receipt"];

// Phones show each row as a block, and display: block drops table semantics, so roles are explicit.
export function Evidence() {
  const { entries } = parseEvidence(evidence, "docs/evidence.json", "the evidence page cannot list payments");
  const rows = evidenceRows(entries);
  // The first testnet call, a summary: the probe posts to /api/summarize, and another route's call would get 404.
  const paidCallId = entries.find((e) => e.kind === "call" && e.network === "test" && e.callId)?.callId ?? null;
  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1>Payment evidence</h1>
        <p className={styles.lead}>
          Every served payment our own team made to test and run Zatoll, with its transaction on a public explorer. Payments by
          anyone else are never listed.
        </p>
        <p>
          These are our own payments, published on purpose so anyone can check them on the chain. A normal receipt
          never shows the txid. Rows are in time order: when the call was served, or when the top-up was recorded.
        </p>
      </div>
      {rows.length === 0 ? (
        <p>No payments are published yet.</p>
      ) : (
        <table className={styles.table} role="table" aria-label="Published payments">
          <thead role="rowgroup">
            <tr role="row">
              {COLUMNS.map((column) => (
                <th key={column} scope="col" role="columnheader">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.txid} role="row">
                <th scope="row" role="rowheader" data-column={COLUMNS[0]}>{row.kind}</th>
                <td role="cell" data-column={COLUMNS[1]}>{row.date}</td>
                <td role="cell" data-column={COLUMNS[2]}>{row.amount}</td>
                <td role="cell" data-column={COLUMNS[3]}>{groupDigits(row.height)}</td>
                <td role="cell" data-column={COLUMNS[4]}>
                  <a href={row.explorerUrl} className={styles.mono} title={row.txid}>{middleTruncate(row.txid)}</a>
                </td>
                <td role="cell" data-column={COLUMNS[5]}>
                  {row.receiptUrl && <a href={row.receiptUrl}>Open receipt</a>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <JudgeCheck />
      <section className={styles.section} aria-labelledby="check">
        <h2 id="check">Check only the transactions</h2>
        <p>
          From <code>web/</code>, with no key and no daemon, run <code>npm run audit:payments</code>. It asks the public
          explorer zecblock.com whether each transaction is mined at the stated block, and counts its transparent inputs
          and outputs and its shielded actions. On our last run every transaction here had no transparent input or
          output and used one shielded pool, so each is fully shielded. The explorer cannot show the amount or that a
          payment belongs to Zatoll.
        </p>
        <p>The mainnet sale ran on its own copy of the app, so its receipt is not online.</p>
      </section>
      <section className={styles.section} aria-labelledby="refuses">
        <h2 id="refuses">What the server refuses</h2>
        <p>
          Real answers from this server. Nothing is paid. Each button sends one request to <code>/api/summarize</code>{" "}
          with a payment header that should not work, and shows the status and message that came back.
        </p>
        <RefusalChecks setup={refusalProbes(paidCallId)} />
      </section>
      <PrivacyTrust />
    </main>
  );
}

import { REPO_URL } from "@/components/ui";
import { LEAKS, MASKED, TRUST } from "./privacy-content";
import styles from "./pages.module.css";

function TextTable({ label, columns, rows }: { label: string; columns: string[]; rows: string[][] }) {
  // Phones show each row as a block, and display: block drops table semantics, so roles are explicit.
  return (
    <table className={`${styles.table} ${styles.stacked}`} role="table" aria-label={label}>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((column) => (
            <th key={column} scope="col" role="columnheader">{column}</th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(([head, ...cells]) => (
          <tr key={head} role="row">
            <th scope="row" role="rowheader" data-column={columns[0]}>{head}</th>
            {cells.map((cell, i) => (
              <td key={columns[i + 1]} role="cell" data-column={columns[i + 1]}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PrivacyTrust() {
  return (
    <section className={styles.section} aria-labelledby="privacy">
      <h2 id="privacy">Privacy and trust</h2>
      <p>
        This holds when you pay from a shielded balance in the same pool. A payment straight from a transparent address
        shows its sender and amount on chain.
      </p>
      <h3>What stays private and what still leaks</h3>
      <TextTable label="What stays private and what still leaks" {...LEAKS} />
      <h3>Who must be trusted, and for what</h3>
      <TextTable label="Who must be trusted, and for what" {...TRUST} />
      <h3>Secrets are masked before the model</h3>
      <p>
        Before the text leaves our server, these are replaced with a tag such as <code>[card]</code>, and the answer
        says how many were masked: {MASKED.join(", ")}. We store only a keyed hash of the text you send, and delete the
        model output 24 hours after it is served.
      </p>
      <h3>A viewing key for an auditor</h3>
      <p>
        Give an accountant or an auditor the viewing key of the receiving wallet. In a watch-only wallet of their own
        it shows every paid call, amount and memo, with no way to spend, and{" "}
        <code>npm run audit:payments -- --decrypt</code> checks the amount and memo of each published payment. The key
        never needs to reach the web server&apos;s users or Overpay. We do not publish ours, because it would reveal
        every payment to that wallet.
      </p>
      <p>
        The long version is in the <a href={`${REPO_URL}/blob/main/docs/threat-model.md`}>threat model</a>.
      </p>
    </section>
  );
}

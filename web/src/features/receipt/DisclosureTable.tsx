import table from "./disclosure.module.css";
import styles from "./receipt.module.css";

type OnChain = "Hidden" | "Public" | "Not on chain";

// Wording follows SPEC.md, Threat model. Change both together.
const ROWS: { what: string; chain: OnChain; seenBy: string }[] = [
  { what: "Sender", chain: "Hidden", seenBy: "Only the payer" },
  { what: "Amount", chain: "Hidden", seenBy: "The API operator and anyone with this receipt. The price is public, so it can be guessed." },
  { what: "Memo", chain: "Hidden", seenBy: "The API operator" },
  { what: "Link between calls", chain: "Hidden", seenBy: "The API operator can link calls by IP address and timing" },
  { what: "Fee, number of actions, block time", chain: "Public", seenBy: "Everyone" },
  { what: "IP address and request time", chain: "Not on chain", seenBy: "The API operator. The request time is also on this receipt." },
];

export function DisclosureTable({ route }: { route: string }) {
  // the inspect route answers by itself, the others pass the text on
  const readers = route === "inspect" ? "The API operator" : "The API operator, Overpay and the model provider";
  const rows = [...ROWS, { what: "Text sent to the API", chain: "Not on chain" as const, seenBy: readers }];
  return (
    <section aria-labelledby="disclosure" className={styles.disclosure}>
      <h2 id="disclosure" className={styles.heading}>
        What Zcash hides and what still leaks
      </h2>
      {/* explicit roles: the stacked phone layout drops the native table semantics */}
      <table className={table.table} role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Detail</th>
            <th scope="col" role="columnheader">On the public chain</th>
            <th scope="col" role="columnheader">Who can still see it</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(({ what, chain, seenBy }) => (
            <tr key={what} role="row">
              <th scope="row" role="rowheader">{what}</th>
              <td role="cell" data-column="On the public chain">
                <span className={`${table.chainLabel} ${chain === "Hidden" ? styles.ok : styles.muted}`}>{chain}</span>
              </td>
              <td role="cell" data-column="Who can still see it">{seenBy}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.note}>
        This holds when the payer sends from a shielded balance. A payment straight from a transparent address shows its
        sender and amount on chain.
      </p>
    </section>
  );
}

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
  { what: "Text sent to the API", chain: "Not on chain", seenBy: "The API operator, Overpay and the model provider" },
];

export function DisclosureTable() {
  return (
    <section aria-labelledby="disclosure" className={styles.disclosure}>
      <h2 id="disclosure" className={styles.heading}>
        What Zcash hides and what still leaks
      </h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Detail</th>
            <th scope="col">On the public chain</th>
            <th scope="col">Who can still see it</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ what, chain, seenBy }) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>
                <span className={`${styles.chainLabel} ${chain === "Hidden" ? styles.ok : styles.muted}`}>{chain}</span>
              </td>
              <td data-label="Who can still see it">{seenBy}</td>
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

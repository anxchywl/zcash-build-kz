import { REFUSALS } from "./content";
import styles from "./Agents.module.css";

const COLUMNS = ["What a page or an API tries", "What the tool does"];

// Phones show each row as a block, and display: block drops table semantics, so roles are explicit.
export function RefusalTable() {
  return (
    <table className={`${styles.table} ${styles.stacked}`} role="table" aria-labelledby="refuses">
      <thead role="rowgroup">
        <tr role="row">
          {COLUMNS.map((column) => (
            <th key={column} scope="col" role="columnheader">{column}</th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {REFUSALS.map(({ attempt, response }) => (
          <tr key={attempt} role="row">
            <td role="cell" data-column={COLUMNS[0]}>{attempt}</td>
            <td role="cell" data-column={COLUMNS[1]}>{response}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

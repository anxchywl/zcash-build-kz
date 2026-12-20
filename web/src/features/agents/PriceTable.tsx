import { groupDigits } from "@/components/ui";
import type { PriceRow } from "./price-rows";
import styles from "./Agents.module.css";

const COLUMNS = ["Method", "Path", "What it sells", "Price in zat", "Price", "Confirmations"];

// Phones show each row as a block, and display: block drops table semantics, so roles are explicit.
export function PriceTable({ rows }: { rows: PriceRow[] }) {
  if (rows.length === 0) return <p>This server sells no paid routes right now.</p>;
  return (
    <table className={styles.table} role="table" aria-labelledby="prices">
      <thead role="rowgroup">
        <tr role="row">
          {COLUMNS.map((column) => (
            <th key={column} scope="col" role="columnheader">{column}</th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row) => {
          const cells = [row.method, row.path, row.description, groupDigits(row.priceZat), row.price, String(row.minConfirmations)];
          return (
            <tr key={`${row.method} ${row.path}`} role="row">
              {cells.map((cell, i) => (
                <td key={COLUMNS[i]} role="cell" data-column={COLUMNS[i]} className={i < 2 ? styles.mono : undefined}>
                  {cell}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

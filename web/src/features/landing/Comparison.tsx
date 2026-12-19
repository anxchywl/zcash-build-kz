import { COMPARISON } from "./content";
import styles from "./Comparison.module.css";

// Phones show each row as a block, and display: block drops table semantics, so roles are explicit.
export function Comparison() {
  const { columns, rows } = COMPARISON;
  return (
    <table className={styles.table} role="table" aria-labelledby="compare">
      <thead role="rowgroup">
        <tr role="row">
          <td role="cell" />
          {columns.map((column) => (
            <th key={column} scope="col" role="columnheader">{column}</th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(({ label, href, cells }) => (
          <tr key={label} role="row">
            <th scope="row" role="rowheader">
              {href ? <a href={href} className={styles.project}>{label}</a> : label}
            </th>
            {cells.map((cell, i) => (
              <td key={columns[i]} role="cell" data-column={columns[i]}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

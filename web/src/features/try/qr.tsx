import { useMemo } from "react";
import { layoutQr, modulesPath } from "./qr-layout";
import styles from "./qr.module.css";

const QUIET_ZONE = 4;

type QrProps = { value: string; label: string; /** the payment has arrived: the code fades so nobody pays twice */ used: boolean };

/** Dark on a light tile in both themes, because many wallet cameras cannot read an inverted code. */
export function Qr({ value, label, used }: QrProps) {
  const { size, finders, mark, path } = useMemo(() => {
    const layout = layoutQr(value);
    return { ...layout, path: modulesPath(layout) };
  }, [value]);
  const full = size + QUIET_ZONE * 2;

  return (
    <figure className={`${styles.frame} ${used ? styles.used : ""}`}>
      <svg
        viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${full} ${full}`}
        className={styles.code}
        {...(used ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
      >
        <path d={path} />
        {/* without its finder squares a used code cannot be scanned and paid twice */}
        {!used && finders.map(([x, y]) => (
          <g key={`${x} ${y}`}>
            <rect x={x + 0.5} y={y + 0.5} width={6} height={6} rx={1.8} className={styles.ring} />
            <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.9} />
          </g>
        ))}
        {/* the keeper's shield, drawn in a 24 by 28 box */}
        <svg x={mark.from} y={mark.from} width={mark.side} height={mark.side} viewBox="-5 -3 34 34">
          <path d="M12 1L23 5V15C23 22 17 25 12 27C7 25 1 22 1 15V5Z" className={styles.shield} />
          <circle cx="12" cy="12" r="3" className={styles.keyhole} />
          <path d="M12 13V19" className={styles.slot} />
        </svg>
      </svg>
      <figcaption className={styles.caption}>{used ? "Payment seen, do not pay again" : "Scan with a Zcash wallet"}</figcaption>
    </figure>
  );
}

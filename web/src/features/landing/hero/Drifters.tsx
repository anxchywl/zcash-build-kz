"use client";

import { useRef } from "react";
import { useScatter } from "./text-boxes";
import { useDrift } from "./useDrift";
import styles from "./drifters.module.css";

const COIN = (
  <>
    <circle cx="20" cy="20" r="17" />
    <path d="M13 15H27M13 25H27" />
  </>
);
const SHIELD = <path d="M20 3L35 8V20C35 29 28 34 20 37C12 34 5 29 5 20V8Z" />;
const QR = (
  <>
    <path d="M4 4H16V16H4ZM24 4H36V16H24ZM4 24H16V36H4Z" />
    <path d="M24 25H28M34 25V29M26 34H30M35 35V35.1" />
  </>
);
const TILE = (
  <>
    <rect x="2" y="9" width="36" height="22" rx="4" />
    <text x="20" y="25" textAnchor="middle">402</text>
  </>
);

/** Coin, 402 tag, shield and QR mark, by the kind number a spot carries. */
const KINDS = [
  { art: COIN, tone: styles.accent },
  { art: TILE, tone: styles.ink },
  { art: SHIELD, tone: styles.primary },
  { art: QR, tone: styles.ink },
];

/** Faint shapes scattered beside the content of the whole landing page, giving way a little to the cursor.
 *  Decoration only. */
export function Drifters() {
  const layer = useRef<HTMLDivElement>(null);
  const spots = useScatter(layer);
  useDrift(layer, spots);

  return (
    <div className={styles.layer} ref={layer} aria-hidden="true" data-testid="drifters" data-placed={spots ? "" : undefined}>
      {spots?.map(({ x, y, size, kind, turn }) => (
        <svg
          key={`${Math.round(x)} ${Math.round(y)}`}
          viewBox="0 0 40 40"
          className={`${styles.shape} ${KINDS[kind].tone}`}
          style={{ width: size, height: size, left: x, top: y, rotate: `${turn}deg` }}
        >
          {KINDS[kind].art}
        </svg>
      ))}
    </div>
  );
}

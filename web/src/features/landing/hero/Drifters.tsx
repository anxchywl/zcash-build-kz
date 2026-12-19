"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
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

/** Home places in percent of the free room in the layer: from 0 to 100 a shape fits inside, a little outside is fine. */
const SHAPES: { art: ReactNode; size: number; x: number; y: number; turn: number; tone: string; wide?: boolean }[] = [
  { art: COIN, size: 46, x: 30, y: -4, turn: -12, tone: styles.accent, wide: true },
  { art: TILE, size: 64, x: 44, y: 4, turn: 10, tone: styles.ink, wide: true },
  { art: SHIELD, size: 52, x: 90, y: 8, turn: 12, tone: styles.primary },
  { art: QR, size: 48, x: 12, y: 107, turn: -14, tone: styles.ink, wide: true },
  { art: COIN, size: 32, x: 51, y: 52, turn: 16, tone: styles.accent, wide: true },
  { art: COIN, size: 40, x: 97, y: 30, turn: 8, tone: styles.accent },
  { art: TILE, size: 56, x: 30, y: 106, turn: -8, tone: styles.accent, wide: true },
  { art: SHIELD, size: 36, x: 48, y: 105, turn: -10, tone: styles.primary, wide: true },
  { art: QR, size: 40, x: 62, y: -2, turn: 14, tone: styles.ink, wide: true },
];

/** Shapes behind the hero that rest and move out of the way of the cursor. Decoration only. */
export function Drifters() {
  const layer = useRef<HTMLDivElement>(null);
  useDrift(layer);

  return (
    <div className={styles.layer} ref={layer} aria-hidden="true" data-testid="drifters">
      {SHAPES.map(({ art, size, x, y, turn, tone, wide }) => (
        <svg
          key={`${x} ${y}`}
          viewBox="0 0 40 40"
          className={`${styles.shape} ${tone} ${wide ? styles.wide : ""}`}
          style={{ width: size, height: size, left: `calc((100% - ${size}px) * ${x / 100})`, top: `calc((100% - ${size}px) * ${y / 100})`, rotate: `${turn}deg` } as CSSProperties}
        >
          {art}
        </svg>
      ))}
    </div>
  );
}

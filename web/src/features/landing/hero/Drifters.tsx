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

/** Wished places in percent of the room in the layer. The script moves each to the nearest place clear of the text. */
const SHAPES: { art: ReactNode; size: number; x: number; y: number; turn: number; tone: string; wide?: boolean }[] = [
  { art: SHIELD, size: 52, x: 90, y: 6, turn: 12, tone: styles.primary },
  { art: COIN, size: 40, x: 98, y: 40, turn: 8, tone: styles.accent },
  { art: TILE, size: 64, x: 62, y: 4, turn: 10, tone: styles.ink, wide: true },
  { art: QR, size: 40, x: 76, y: 2, turn: 14, tone: styles.ink, wide: true },
  { art: COIN, size: 46, x: 60, y: 50, turn: -12, tone: styles.accent, wide: true },
  { art: QR, size: 48, x: 64, y: 96, turn: -14, tone: styles.ink, wide: true },
  { art: TILE, size: 56, x: 82, y: 98, turn: -8, tone: styles.accent, wide: true },
  { art: SHIELD, size: 36, x: 98, y: 88, turn: -10, tone: styles.primary, wide: true },
  { art: COIN, size: 32, x: 56, y: 88, turn: 16, tone: styles.accent, wide: true },
];

/** Shapes behind the hero that rest beside the text and give way a little to the cursor. Decoration only. */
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

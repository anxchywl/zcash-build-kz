"use client";

import { useRef } from "react";
import { Robot } from "./Robot";
import { useKeeper } from "./useKeeper";
import styles from "./keeper.module.css";
import palette from "./palette.module.css";

const STRIPES = [0, 1, 2, 3, 4];

/** The toll keeper takes a coin from an agent and lifts the bar. Decoration: the text next to it says the same. */
export function Keeper() {
  const scene = useRef<HTMLDivElement>(null);
  useKeeper(scene);

  return (
    <div className={`${styles.scene} ${palette.scene}`} ref={scene} aria-hidden="true" data-testid="keeper">
      <svg viewBox="0 0 420 290" className={styles.svg}>
        <path d="M6 262H414" className={styles.line} />
        <Robot />

        <g className={styles.keeper}>
          <path d="M90 240V262H76M132 240V262H146" className={styles.line} />
          <path
            d="M52 240C46 170 58 92 111 92S176 170 170 240C150 246 72 246 52 240Z"
            className={styles.coat}
          />
          <path d="M50 202C80 212 142 212 172 202V218C142 228 80 228 50 218Z" className={styles.belt} />
          <rect x="101" y="204" width="20" height="18" rx="3" className={styles.paper} />

          <g className={styles.eyes}>
            <ellipse cx="94" cy="139" rx="14" ry="18" className={styles.paper} />
            <ellipse cx="132" cy="139" rx="14" ry="18" className={styles.paper} />
            <g className={styles.gaze}>
              <g className={styles.pupils}>
                <ellipse cx="97" cy="141" rx="5" ry="8" />
                <ellipse cx="135" cy="141" rx="5" ry="8" />
              </g>
            </g>
          </g>
          <path d="M83 142C90 133 99 133 106 142M121 142C128 133 137 133 144 142" className={styles.happy} />
          <path
            d="M113 168C104 160 92 162 84 174C94 182 106 181 113 174C120 181 132 182 142 174C134 162 122 160 113 168Z"
            className={styles.moustache}
          />

          <g className={styles.cap}>
            <path d="M66 100C62 66 82 50 112 50S162 66 157 100C130 92 94 92 66 100Z" className={styles.hat} />
            <path d="M66 100C94 92 130 92 157 100L172 110C140 102 92 102 62 110Z" className={styles.belt} />
            <path d="M112 62L124 66V74C124 81 118 85 112 88C106 85 100 81 100 74V66Z" className={styles.badge} />
          </g>

          {/* drawn before the shield, so a paid coin goes behind it */}
          <g className={styles.coin}>
            <circle cx="266" cy="155" r="17" className={styles.coinFace} />
            <path d="M259 150H273M259 160H273" className={styles.coinMark} />
          </g>

          <g className={styles.shield}>
            <path d="M64 178C48 182 40 190 36 200" className={styles.limb} />
            <path
              d="M38 164L70 174V204C70 224 54 234 38 242C22 234 6 224 6 204V174Z"
              className={styles.shieldFace}
            />
            <path d="M38 170L64 178V204C64 219 51 228 38 235C25 228 12 219 12 204V178Z" className={styles.shieldRim} />
            <circle cx="38" cy="196" r="6" className={styles.keyhole} />
            <path d="M38 198V212" className={styles.keyslot} />
          </g>
          <g className={styles.hand}>
            <path d="M162 184C176 186 186 180 192 168" className={styles.limb} />
            <path d="M186 168C188 174 196 174 200 167" className={styles.line} />
            {/* a pocket watch, paper and ink so it never reads as the coin */}
            <g className={styles.watch}>
              <path d="M193 167L188 186" className={styles.chain} />
              <circle cx="193" cy="157" r="10" className={styles.paper} />
              <path d="M193 151V157L197 159" className={styles.chain} />
            </g>
          </g>
        </g>

        <rect x="206" y="206" width="18" height="56" rx="3" className={styles.coat} />
        <g className={styles.bar} data-bar>
          {STRIPES.map((i) => (
            <path key={i} d={`M${222 + i * 36} 212h36v14h-36Z`} className={i % 2 ? styles.band : styles.stripe} />
          ))}
          <circle cx="215" cy="219" r="13" className={styles.belt} />
        </g>
      </svg>
    </div>
  );
}

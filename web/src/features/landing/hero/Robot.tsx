import styles from "./keeper.module.css";

/** The agent that comes to pay: a small box on two legs. */
export function Robot() {
  return (
    <g className={styles.robot} data-robot>
      <path d="M312 242V262H302M342 242V262H352" className={styles.line} />
      <rect x="294" y="186" width="66" height="58" rx="10" className={styles.robotBody} />
      <path d="M360 204C372 206 378 216 376 228" className={`${styles.limb} ${styles.robotArm}`} />
      <path d="M294 202C280 200 270 190 267 172" className={styles.limb} />
      <g className={styles.robotHead}>
        <g className={styles.mast}>
          <path d="M327 128V114" className={styles.line} />
          <circle cx="327" cy="109" r="6" className={styles.antenna} />
        </g>
        <rect x="286" y="128" width="82" height="56" rx="14" className={styles.robotBody} />
        <rect x="296" y="138" width="62" height="32" rx="8" className={styles.screen} />
        <path d="M312 148V158M342 148V158" className={styles.robotEyes} />
        <path d="M306 157C309 150 315 150 318 157M336 157C339 150 345 150 348 157" className={styles.robotHappy} />
        <text x="327" y="161" textAnchor="middle" className={styles.price}>402</text>
      </g>
    </g>
  );
}

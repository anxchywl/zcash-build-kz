import styles from "./FixtureBanner.module.css";

/** Render it whenever the data on screen has `source: "fixture"`. */
export function FixtureBanner() {
  return <p className={styles.banner}>Fixture data, no payment was made</p>;
}

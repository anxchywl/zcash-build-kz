import styles from "./Skeleton.module.css";

type SkeletonProps = { width?: number | string; height?: number | string; lines?: number };

/** Decorative: put `aria-busy` on the region that is loading. */
export function Skeleton({ width = "100%", height = 20, lines = 1 }: SkeletonProps) {
  return (
    <span className={styles.group} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={styles.bar} style={{ width, height }} />
      ))}
    </span>
  );
}

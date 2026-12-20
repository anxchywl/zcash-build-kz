/** Groups the thousands with a no-break space, as in 100 000. */
export const groupDigits = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");

const HEAD = 10;
const TAIL = 8;
const GAP = "...";

/** Keeps the first 10 and last 8 characters of an address or txid. */
export function middleTruncate(value: string): string {
  if (value.length <= HEAD + GAP.length + TAIL) return value;
  return `${value.slice(0, HEAD)}${GAP}${value.slice(-TAIL)}`;
}

/** Whole timestamps give whole seconds; tenths show only when the data has them. */
export function formatElapsed(seconds: number): string {
  const s = Math.max(0, seconds);
  if (s < 0.1) return "under 1 s";
  const tenths = Math.round(s * 10) / 10;
  if (tenths < 120) return `${tenths} s`;
  const whole = Math.round(s);
  if (whole < 3600) return join(Math.floor(whole / 60), "min", whole % 60, "s");
  const minutes = Math.round(whole / 60);
  return join(Math.floor(minutes / 60), "h", minutes % 60, "min");
}

function join(major: number, majorUnit: string, minor: number, minorUnit: string): string {
  return minor === 0 ? `${major} ${majorUnit}` : `${major} ${majorUnit} ${minor} ${minorUnit}`;
}

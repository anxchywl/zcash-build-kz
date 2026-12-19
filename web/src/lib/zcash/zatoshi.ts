// Money is integer zatoshi end to end; ZEC strings exist only at the edges (input, display, ZIP-321).
export const ZAT_PER_ZEC = 100_000_000;
export const MAX_ZAT = 21_000_000 * ZAT_PER_ZEC;

export class AmountError extends Error {}

export function assertZat(zat: number): number {
  if (!Number.isSafeInteger(zat)) throw new AmountError("amount must be an integer number of zatoshi");
  if (zat < 0) throw new AmountError("amount cannot be negative");
  if (zat > MAX_ZAT) throw new AmountError("amount is above the ZEC supply");
  return zat;
}

/** Parse a decimal ZEC string such as "0.0001" into zatoshi. Rejects floats, signs, exponents and more than 8 decimals. */
export function parseZec(input: string): number {
  const s = input.trim();
  const m = /^(\d+)(?:\.(\d{1,8}))?$/.exec(s);
  if (!m) {
    if (/^\d+\.\d{9,}$/.test(s)) throw new AmountError("ZEC has at most 8 decimals");
    throw new AmountError("not a ZEC amount");
  }
  const whole = Number(m[1]);
  const frac = Number((m[2] ?? "").padEnd(8, "0"));
  return assertZat(whole * ZAT_PER_ZEC + frac);
}

/** Format zatoshi as a ZEC string without trailing zeros, as ZIP-321 expects ("0.0001", "1"). */
export function formatZec(zat: number): string {
  assertZat(zat);
  const whole = Math.floor(zat / ZAT_PER_ZEC);
  const frac = String(zat % ZAT_PER_ZEC).padStart(8, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : String(whole);
}

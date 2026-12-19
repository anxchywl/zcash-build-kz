import type { Topup } from "@/features/payments";

const DAY = 86_400;

/** Dollars with cents. Amounts under one cent keep four decimals, or an AI cost of 0.08 cents would read as $0.00. */
export function formatCents(cents: number): string {
  const dollars = Math.abs(cents) / 100;
  const small = dollars > 0 && dollars < 0.01;
  const text = dollars.toLocaleString("en-US", {
    minimumFractionDigits: small ? 4 : 2,
    maximumFractionDigits: small ? 4 : 2,
  });
  return `${cents < 0 ? "-" : ""}$${text}`;
}

export function formatTime(at: number, now = Date.now() / 1000): string {
  const age = Math.max(0, Math.floor(now - at));
  if (age < 5) return "just now";
  if (age < 60) return `${age} s ago`;
  if (age < 3600) return `${Math.floor(age / 60)} min ago`;
  if (age < DAY) return `${Math.floor(age / 3600)} h ago`;
  return formatDate(at);
}

export function formatDate(at: number): string {
  return new Date(at * 1000).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** US cents per zatoshi that the last top-up really got, the only ZEC price the API reports. */
export function topupRate(topup: Topup | null | undefined): number | null {
  return topup ? topup.amountCents / topup.amountZat : null;
}

export function marginCents(zat: number, costCents: number, rate: number | null): number | null {
  return rate === null ? null : zat * rate - costCents;
}

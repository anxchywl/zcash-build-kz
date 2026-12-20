import type { CallPublic } from "@/features/payments";

export type Tone = "ok" | "current" | "danger" | "muted";
export type Outcome = { label: string; tone: Tone; detail: string };

export function describeOutcome({ payment, servedAt, minConfirmations }: CallPublic): Outcome {
  const { status, late } = payment;
  const paid = status === "confirmed" || (status === "seen" && minConfirmations === 0);

  if (servedAt !== null) {
    if (status !== "seen" && status !== "confirmed") {
      return {
        label: "Served, payment no longer on chain",
        tone: "danger",
        detail: "The call was served after its payment arrived. The chain no longer shows the full payment.",
      };
    }
    return {
      label: "Paid and served",
      tone: "ok",
      detail: late
        ? "The payment arrived late, after the request expired. The call was still served."
        : "The payment arrived and the API returned its result.",
    };
  }
  if (paid) {
    return {
      label: "Paid, not served yet",
      tone: "current",
      detail: late
        ? "The payment arrived late, after the request expired. The payer can still retry the call to get the result."
        : "The payment arrived. The payer retries the call to get the result.",
    };
  }
  switch (status) {
    case "underpaid":
      return {
        label: "Underpaid, not served",
        tone: "danger",
        detail: "A payment arrived but it is below the price. The call is served once the missing amount is paid.",
      };
    case "expired":
      return {
        label: "Expired, not paid",
        tone: "danger",
        detail: "No payment arrived before the request expired. Nothing was served.",
      };
    case "requested":
      return { label: "Not paid yet", tone: "muted", detail: "The API asked for payment and none has arrived." };
    default:
      return {
        label: "Payment seen, not confirmed yet",
        tone: "current",
        detail: `This call needs ${minConfirmations} ${minConfirmations === 1 ? "confirmation" : "confirmations"} before it is served.`,
      };
  }
}

/** Where an unserved call goes on. Only summaries can be paid and collected on /try. */
export function nextStep({ id, route, servedAt, payment }: CallPublic): { href: string; label: string } | null {
  if (servedAt !== null) return null;
  if (route === "summarize" && payment.status !== "expired") {
    const paid = payment.status === "seen" || payment.status === "confirmed";
    return { href: `/try?call=${id}`, label: paid ? "Get the result" : "Open the payment page" };
  }
  return payment.paidZat === 0 ? { href: "/try", label: "Start a new call" } : null;
}

export function describeConfirmed({ payment, servedAt }: CallPublic): string {
  if (payment.confirmedAt !== null) return "Yes";
  // a served call was paid once, so the chain dropped its payment
  if (payment.seenAt === null && servedAt !== null) return "No payment on chain now";
  if (payment.status === "expired") return "No";
  if (payment.seenAt === null) return "Not yet";
  return payment.status === "underpaid" ? "Not paid in full" : "Not yet. Reload to check again.";
}

const utc = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

/** "19 Dec 2026, 16:48 UTC". The timeline carries the seconds between steps. */
export function formatTime(unixSeconds: number): string {
  const part = Object.fromEntries(utc.formatToParts(unixSeconds * 1000).map(({ type, value }) => [type, value]));
  return `${part.day} ${part.month} ${part.year}, ${part.hour}:${part.minute} UTC`;
}

export const networkName = (network: CallPublic["network"]) => (network === "test" ? "Zcash testnet" : "Zcash mainnet");

/** Cents to dollars. A call costs a fraction of a cent, so two decimals would round it to zero. */
export const formatCost = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;

import type { PaymentStatus } from "@/features/payments";

export type TimelineCall = {
  /** unix seconds */
  createdAt: number;
  seenAt: number | null;
  confirmedAt: number | null;
  servedAt: number | null;
  status: PaymentStatus;
  /** 0: the call is served from the mempool, so its block comes after the answer */
  minConfirmations: number;
  /** operator views only, the public call has none */
  height?: number | null;
  /** unix seconds, while somebody waits for this call: the current step then counts up */
  now?: number | null;
};

export type StepTone = "done" | "current" | "future" | "failed";
export type TimelineStep = {
  key: string;
  label: string;
  tone: StepTone;
  /** done steps: seconds after the 402 was issued */
  at?: number;
  /** the current step while somebody waits: seconds since the step before it */
  waiting?: number;
  /** the block of a confirmed step, or the reason a call stopped */
  detail?: string;
  /** one line under the current step on what happens next */
  hint?: string;
};

const LABELS: Record<string, string> = {
  issued: "402 issued",
  seen: "Payment seen",
  served: "Answer served",
  confirmed: "Confirmed on chain",
  expired: "Payment expired",
  underpaid: "Payment underpaid",
};

const FAILURE: Partial<Record<PaymentStatus, string>> = {
  expired: "no full payment in time",
  underpaid: "less than the price arrived",
};

function hintFor(key: string, live: boolean): string | undefined {
  if (key === "seen") return live ? "Waiting for your wallet to send the payment" : undefined;
  if (key === "confirmed") return "Waiting for a block, Zcash adds one about every 75 seconds";
  if (key === "served") return live ? "Payment found, making the answer" : undefined;
  return undefined;
}

/**
 * Steps that happened, in the order they happened, each with the time since the 402 was issued.
 * Then the step in progress, then the steps to come, in the order this call needs them.
 */
export function timelineSteps(call: TimelineCall): TimelineStep[] {
  const reached = [
    { key: "seen", at: call.seenAt },
    { key: "confirmed", at: call.confirmedAt },
    { key: "served", at: call.servedAt },
  ]
    .filter((s): s is { key: string; at: number } => s.at !== null)
    .sort((a, b) => a.at - b.at);

  const steps: TimelineStep[] = [
    { key: "issued", label: LABELS.issued, tone: "done" },
    ...reached.map(({ key, at }): TimelineStep => ({
      key,
      label: LABELS[key],
      at: at - call.createdAt,
      detail: key === "confirmed" && call.height ? `block ${call.height}` : undefined,
      tone: "done",
    })),
  ];

  const failure = call.servedAt === null ? FAILURE[call.status] : undefined;
  if (failure) return [...steps, { key: call.status, label: LABELS[call.status], detail: failure, tone: "failed" }];

  const order = call.minConfirmations === 0 ? ["seen", "served", "confirmed"] : ["seen", "confirmed", "served"];
  const missing = order.filter((key) => !reached.some((step) => step.key === key) && (key !== "seen" || reached.length === 0));
  const live = Boolean(call.now) && call.servedAt === null;

  return [
    ...steps,
    ...missing.map((key, i): TimelineStep => {
      if (i > 0) return { key, label: LABELS[key], tone: "future" };
      const since = reached.at(-1)?.at ?? call.createdAt;
      const waiting = live && call.now ? Math.max(0, Math.floor(call.now - since)) : undefined;
      return { key, label: LABELS[key], tone: "current", waiting, hint: hintFor(key, live) };
    }),
  ];
}

/** "2 min 5 s" read aloud: "2 minutes 5 seconds". */
export function spokenElapsed(text: string): string {
  const words: Record<string, [string, string]> = { s: ["second", "seconds"], min: ["minute", "minutes"], h: ["hour", "hours"] };
  return text.replace(/([\d.]+) (s|min|h)\b/g, (_, n: string, unit: string) => `${n} ${words[unit][n === "1" ? 0 : 1]}`);
}

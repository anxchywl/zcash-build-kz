import type { PaymentStatus } from "@/features/payments";
import { formatElapsed } from "./format";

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
export type TimelineStep = { key: string; label: string; detail?: string; tone: StepTone };

const FAILURE: Partial<Record<PaymentStatus, string>> = {
  expired: "no full payment in time",
  underpaid: "less than the price arrived",
};

/**
 * Steps that happened, in the order they happened, each with the time since the 402 was issued.
 * Then the steps to come, in the order this call needs them.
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
    { key: "issued", label: "402 issued", tone: "done" },
    ...reached.map(({ key, at }): TimelineStep => ({
      key,
      label: `${key} ${formatElapsed(at - call.createdAt)}`,
      detail: key === "confirmed" && call.height ? `block ${call.height}` : undefined,
      tone: "done",
    })),
  ];

  const failure = call.servedAt === null ? FAILURE[call.status] : undefined;
  if (failure) return [...steps, { key: call.status, label: call.status, detail: failure, tone: "failed" }];

  const current = steps[steps.length - 1];
  current.tone = "current";
  if (call.now && call.servedAt === null) {
    current.detail = `waiting ${formatElapsed(Math.floor(call.now - (reached.at(-1)?.at ?? call.createdAt)))}`;
  }

  const order = call.minConfirmations === 0 ? ["seen", "served", "confirmed"] : ["seen", "confirmed", "served"];
  const missing = order.filter((key) => !reached.some((step) => step.key === key) && (key !== "seen" || reached.length === 0));
  return [...steps, ...missing.map((key): TimelineStep => ({ key, label: key, tone: "future" }))];
}

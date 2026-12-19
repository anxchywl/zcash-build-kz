import type { PaymentStatus } from "@/features/payments";
import { formatElapsed } from "./format";

export type TimelineCall = {
  /** unix seconds */
  createdAt: number;
  seenAt: number | null;
  confirmedAt: number | null;
  servedAt: number | null;
  status: PaymentStatus;
  /** operator views only, the public call has none */
  height?: number | null;
};

export type StepTone = "done" | "current" | "future" | "failed";
export type TimelineStep = { key: string; label: string; detail?: string; tone: StepTone };

const FAILURE: Partial<Record<PaymentStatus, string>> = {
  expired: "no full payment in time",
  underpaid: "less than the price arrived",
};

/**
 * Steps in the order they happened, each with the time since the 402 was issued. A call served
 * from the mempool is confirmed after it is served, so `confirmed` shows only once it happened.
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

  steps[steps.length - 1].tone = "current";
  if (reached.length === 0) steps.push({ key: "seen", label: "seen", tone: "future" });
  if (call.servedAt === null) steps.push({ key: "served", label: "served", tone: "future" });
  return steps;
}

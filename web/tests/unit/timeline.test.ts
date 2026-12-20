import { describe, expect, it } from "vitest";
import { formatElapsed, middleTruncate } from "@/components/ui/format";
import { spokenElapsed, timelineSteps, type TimelineCall } from "@/components/ui/timeline-steps";
import fixtures from "../../fixtures/api/calls-public.json";
import { CallPublicSchema } from "@/features/payments";

const T0 = 1_766_152_800;
const base: TimelineCall = { createdAt: T0, seenAt: null, confirmedAt: null, servedAt: null, status: "requested", height: null, minConfirmations: 0 };
const line = (call: Partial<TimelineCall>) =>
  timelineSteps({ ...base, ...call }).map(
    (s) =>
      `${s.tone}: ${s.label}${s.at !== undefined ? ` ${formatElapsed(s.at)}` : ""}${s.detail ? `, ${s.detail}` : ""}` +
      `${s.waiting !== undefined ? `, waiting ${s.waiting}` : ""}${s.hint ? `, hint ${s.hint}` : ""}`,
  );

describe("formatElapsed", () => {
  it.each([
    [0, "under 1 s"],
    [-5, "under 1 s"],
    [4, "4 s"],
    [3.8, "3.8 s"],
    [119.94, "119.9 s"],
    [119.96, "2 min"],
    [125, "2 min 5 s"],
    [3599.7, "1 h"],
    [3900, "1 h 5 min"],
  ])("%s seconds", (seconds, text) => expect(formatElapsed(seconds)).toBe(text));
});

describe("timelineSteps", () => {
  it("matches the signature line for a call served from the mempool", () => {
    expect(line({ status: "seen", seenAt: T0 + 3.8, servedAt: T0 + 6.1 })).toEqual([
      "done: 402 issued",
      "done: Payment seen 3.8 s",
      "done: Answer served 6.1 s",
      "current: Confirmed on chain, hint Waiting for a block, Zcash adds one about every 75 seconds",
    ]);
  });

  it("puts the next step in progress and mutes the steps after it", () => {
    expect(line({})).toEqual(["done: 402 issued", "current: Payment seen", "future: Answer served", "future: Confirmed on chain"]);
    expect(line({ status: "seen", seenAt: T0 + 3 })).toEqual([
      "done: 402 issued",
      "done: Payment seen 3 s",
      "current: Answer served",
      "future: Confirmed on chain",
    ]);
  });

  it("puts the block before the answer when the route asks for confirmations", () => {
    expect(line({ minConfirmations: 1 }).slice(2)).toEqual(["future: Confirmed on chain", "future: Answer served"]);
    expect(line({ minConfirmations: 1, status: "seen", seenAt: T0 + 3 }).slice(1)).toEqual([
      "done: Payment seen 3 s",
      "current: Confirmed on chain, hint Waiting for a block, Zcash adds one about every 75 seconds",
      "future: Answer served",
    ]);
  });

  it("counts the seconds of the current step and says what it waits for while somebody waits", () => {
    expect(line({ now: T0 + 12.7 })[1]).toBe("current: Payment seen, waiting 12, hint Waiting for your wallet to send the payment");
    expect(line({ now: T0 + 12.7, status: "seen", seenAt: T0 + 4 })[2]).toBe("current: Answer served, waiting 8, hint Payment found, making the answer");
    expect(line({ now: T0 - 30 })[1]).toContain("waiting 0");
    for (const call of [{ status: "expired" as const }, { servedAt: T0 + 6 }, { status: "underpaid" as const, seenAt: T0 + 5 }]) {
      expect(line({ now: T0 + 700, ...call }).join()).not.toContain("waiting");
    }
  });

  it("gives no hint about a wallet nobody is waiting on", () => {
    expect(line({}).join()).not.toContain("hint");
  });

  it("orders confirmed by time, before or after served, and ends with every step done", () => {
    expect(line({ status: "confirmed", seenAt: T0 + 4, servedAt: T0 + 6, confirmedAt: T0 + 52, height: 4760290 })).toEqual([
      "done: 402 issued",
      "done: Payment seen 4 s",
      "done: Answer served 6 s",
      "done: Confirmed on chain 52 s, block 4760290",
    ]);
    expect(line({ status: "confirmed", seenAt: T0 + 4, confirmedAt: T0 + 52, servedAt: T0 + 55, height: 10 }).at(-1)).toBe("done: Answer served 55 s");
  });

  it("does not ask for a seen step when the payment was first found in a block", () => {
    expect(line({ status: "confirmed", confirmedAt: T0 + 60, height: 10 })).toEqual([
      "done: 402 issued",
      "done: Confirmed on chain 60 s, block 10",
      "current: Answer served",
    ]);
  });

  it("stops on the failure and its reason", () => {
    expect(line({ status: "expired" })).toEqual(["done: 402 issued", "failed: Payment expired, no full payment in time"]);
    expect(line({ status: "underpaid", seenAt: T0 + 5 }).slice(1)).toEqual(["done: Payment seen 5 s", "failed: Payment underpaid, less than the price arrived"]);
  });

  it("keeps a served call served after a reorg drops its payment", () => {
    expect(line({ servedAt: T0 + 6 }).slice(0, 2)).toEqual(["done: 402 issued", "done: Answer served 6 s"]);
  });

  it("gives every fixture call unique steps and at most one current or failed step", () => {
    for (const raw of fixtures.calls) {
      const { createdAt, servedAt, minConfirmations, payment } = CallPublicSchema.parse(raw);
      const steps = timelineSteps({ createdAt, servedAt, minConfirmations, ...payment });
      expect(new Set(steps.map((s) => s.key)).size).toBe(steps.length);
      expect(steps.filter((s) => s.tone === "current" || s.tone === "failed").length).toBeLessThanOrEqual(1);
    }
  });
});

describe("spokenElapsed", () => {
  it.each([
    ["4 s", "4 seconds"],
    ["1 s", "1 second"],
    ["3.8 s", "3.8 seconds"],
    ["under 1 s", "under 1 second"],
    ["2 min 5 s", "2 minutes 5 seconds"],
    ["1 h 5 min", "1 hour 5 minutes"],
    ["waiting 12 s", "waiting 12 seconds"],
  ])("%s", (text, spoken) => expect(spokenElapsed(text)).toBe(spoken));
});

describe("middleTruncate", () => {
  it("keeps the first 10 and last 8 characters", () => {
    expect(middleTruncate(`utest1abcd${"x".repeat(100)}12345678`)).toBe("utest1abcd...12345678");
  });
  it("leaves short values alone", () => {
    expect(middleTruncate("z402:fx0000000001")).toBe("z402:fx0000000001");
    expect(middleTruncate("a".repeat(21))).toBe("a".repeat(21));
  });
});

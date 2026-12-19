import { describe, expect, it } from "vitest";
import { formatElapsed, middleTruncate } from "@/components/ui/format";
import { timelineSteps, type TimelineCall } from "@/components/ui/timeline-steps";
import fixtures from "../../fixtures/api/calls-public.json";
import { CallPublicSchema } from "@/features/payments";

const T0 = 1_766_152_800;
const base: TimelineCall = { createdAt: T0, seenAt: null, confirmedAt: null, servedAt: null, status: "requested", height: null, minConfirmations: 0 };
const line = (call: Partial<TimelineCall>) =>
  timelineSteps({ ...base, ...call }).map((s) => `${s.tone}: ${s.label}${s.detail ? `, ${s.detail}` : ""}`);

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
      "done: seen 3.8 s",
      "current: served 6.1 s",
      "future: confirmed",
    ]);
  });

  it("mutes the steps that have not happened", () => {
    expect(line({})).toEqual(["current: 402 issued", "future: seen", "future: served", "future: confirmed"]);
    expect(line({ status: "seen", seenAt: T0 + 3 })).toEqual(["done: 402 issued", "current: seen 3 s", "future: served", "future: confirmed"]);
  });

  it("puts the block before the answer when the route asks for confirmations", () => {
    expect(line({ minConfirmations: 1 })).toEqual(["current: 402 issued", "future: seen", "future: confirmed", "future: served"]);
    expect(line({ minConfirmations: 1, status: "seen", seenAt: T0 + 3 }).slice(1)).toEqual(["current: seen 3 s", "future: confirmed", "future: served"]);
  });

  it("counts the seconds of the current step while somebody waits", () => {
    expect(line({ now: T0 + 12.7 })[0]).toBe("current: 402 issued, waiting 12 s");
    expect(line({ now: T0 + 12.7, status: "seen", seenAt: T0 + 4 })[1]).toBe("current: seen 4 s, waiting 8 s");
    expect(line({ now: T0 - 30 })[0]).toBe("current: 402 issued, waiting under 1 s");
    for (const call of [{ status: "expired" as const }, { servedAt: T0 + 6 }, { status: "underpaid" as const, seenAt: T0 + 5 }]) {
      expect(line({ now: T0 + 700, ...call }).join()).not.toContain("waiting");
    }
  });

  it("orders confirmed by time, before or after served", () => {
    expect(line({ status: "confirmed", seenAt: T0 + 4, servedAt: T0 + 6, confirmedAt: T0 + 52, height: 4760290 })).toEqual([
      "done: 402 issued",
      "done: seen 4 s",
      "done: served 6 s",
      "current: confirmed 52 s, block 4760290",
    ]);
    expect(line({ status: "confirmed", seenAt: T0 + 4, confirmedAt: T0 + 52, servedAt: T0 + 55, height: 10 }).at(-1)).toBe("current: served 55 s");
  });

  it("does not ask for a seen step when the payment was first found in a block", () => {
    expect(line({ status: "confirmed", confirmedAt: T0 + 60, height: 10 })).toEqual([
      "done: 402 issued",
      "current: confirmed 60 s, block 10",
      "future: served",
    ]);
  });

  it("ends on the failure and its reason", () => {
    expect(line({ status: "expired" })).toEqual(["done: 402 issued", "failed: expired, no full payment in time"]);
    expect(line({ status: "underpaid", seenAt: T0 + 5 }).at(-1)).toBe("failed: underpaid, less than the price arrived");
  });

  it("keeps a served call served after a reorg drops its payment", () => {
    expect(line({ servedAt: T0 + 6 })).toEqual(["done: 402 issued", "current: served 6 s", "future: confirmed"]);
  });

  it("gives every fixture call unique steps with one current or failed step", () => {
    for (const raw of fixtures.calls) {
      const { createdAt, servedAt, minConfirmations, payment } = CallPublicSchema.parse(raw);
      const steps = timelineSteps({ createdAt, servedAt, minConfirmations, ...payment });
      expect(new Set(steps.map((s) => s.key)).size).toBe(steps.length);
      expect(steps.filter((s) => s.tone === "current" || s.tone === "failed")).toHaveLength(1);
    }
  });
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

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseEvidence, type EvidenceEntry } from "@/features/audit";
import { countPayments, proofLine } from "@/features/landing/proof-count";

const entry = (kind: EvidenceEntry["kind"], network: EvidenceEntry["network"]) => ({ kind, network }) as EvidenceEntry;

describe("proof counter", () => {
  it("counts testnet calls, mainnet sales and top-ups apart", () => {
    const entries = [entry("call", "test"), entry("call", "test"), entry("call", "main"), entry("topup", "main")];
    const count = countPayments(entries);
    expect(count).toEqual({ total: 4, testCalls: 2, mainSales: 1, topups: 1 });
    expect(proofLine(count)).toBe("4 real payments: 2 testnet calls, 1 mainnet sale, 1 Overpay top-up.");
  });

  it("leaves out a kind with no payments", () => {
    expect(proofLine(countPayments([entry("call", "test")]))).toBe("1 real payment: 1 testnet call.");
  });

  it("matches the published evidence file", () => {
    const { entries } = parseEvidence(JSON.parse(readFileSync("../docs/evidence.json", "utf8")), "evidence", "");
    const count = countPayments(entries);
    expect(count.total).toBe(entries.length);
    expect(count.testCalls + count.mainSales + count.topups).toBe(entries.length);
  });
});

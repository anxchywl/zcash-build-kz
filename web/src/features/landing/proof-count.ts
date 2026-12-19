import type { EvidenceEntry } from "@/features/audit";

export const EVIDENCE_URL = "https://github.com/anxchywl/zcash-build-kz/blob/main/docs/evidence.md";

export type ProofCount = { total: number; testCalls: number; mainSales: number; topups: number };

export function countPayments(entries: EvidenceEntry[]): ProofCount {
  const calls = entries.filter((e) => e.kind === "call");
  return {
    total: entries.length,
    testCalls: calls.filter((e) => e.network === "test").length,
    mainSales: calls.filter((e) => e.network === "main").length,
    topups: entries.filter((e) => e.kind === "topup").length,
  };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** For example "8 real payments: 6 testnet calls, 1 mainnet sale, 1 Overpay top-up." */
export function proofLine({ total, testCalls, mainSales, topups }: ProofCount): string {
  const parts = [
    testCalls > 0 && plural(testCalls, "testnet call", "testnet calls"),
    mainSales > 0 && plural(mainSales, "mainnet sale", "mainnet sales"),
    topups > 0 && plural(topups, "Overpay top-up", "Overpay top-ups"),
  ].filter(Boolean);
  return `${plural(total, "real payment", "real payments")}: ${parts.join(", ")}.`;
}

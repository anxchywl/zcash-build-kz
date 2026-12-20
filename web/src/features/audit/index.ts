// Public surface of the audit feature, and the CLI that scripts/audit.ts starts. Server and CLI only.
import path from "node:path";
import { parseArgs } from "node:util";
import { zecdAuditConfig } from "@/lib/env";
import type { ChainClient } from "@/lib/zcash";
import { zecdClient } from "@/lib/zcash/zecd-client";
import { checkDecrypted, checkMined, type CheckResult, type MinedResult } from "./check";
import { explorerHost } from "./explorer";
import { readEvidence, type Evidence, type EvidenceEntry } from "./schema";

export * from "./schema";
export { checkDecrypted, checkMined, type CheckResult } from "./check";
export { judgeCli } from "./judge";
export { explorerHost, lookupTx, type TxLookup } from "./explorer";
export { buildEvidence, evidenceCli, type Skipped, type TopupWithHeight } from "./export";

type Print = (text: string) => void;
export type CliIo = { out: Print; err: Print; fetch: typeof fetch };

const LABELS: Record<CheckResult["status"], string> = {
  pass: "pass",
  partial: "amount only",
  fail: "FAIL",
  unchecked: "COULD NOT CHECK",
  skipped: "not decrypted here",
};

function describe(entry: EvidenceEntry, level1: CheckResult, level2: CheckResult | null): string {
  const who = `${entry.kind.padEnd(5)}  ${entry.network}  ${entry.txid.slice(0, 12)}  height ${entry.height}`;
  const show = (level: number, { status, detail }: CheckResult) => `  level ${level}: ${LABELS[status]}, ${detail}`;
  return who + (entry.callId ? `  ${entry.callId}` : "") + show(1, level1) + (level2 ? show(2, level2) : "");
}

const count = (results: CheckResult[], status: CheckResult["status"]) =>
  results.filter((result) => result.status === status).length;

/**
 * Checks every entry, one at a time to stay gentle on the explorer. True only when there is at
 * least one entry, all passed Level 1 and, with a chain, at least one call matched by amount and memo
 * and no call the wallet can decrypt failed.
 */
export async function runAudit({ entries }: Evidence, chain: ChainClient | null, io: CliIo): Promise<boolean> {
  if (entries.length === 0) throw new Error("the evidence has no entries; nothing was checked");
  const level1: MinedResult[] = [];
  const level2: CheckResult[] = [];
  for (const entry of entries) {
    const mined = await checkMined(entry, io.fetch);
    const decrypted = chain ? await checkDecrypted(entry, chain) : null;
    level1.push(mined);
    if (decrypted) level2.push(decrypted);
    io.out(describe(entry, mined, decrypted));
  }

  const hosts = [...new Set(entries.map(({ network }) => explorerHost(network)))].join(" and ");
  const mined = count(level1, "pass");
  let passed = mined === entries.length;
  io.out(`level 1: ${mined} of ${entries.length} entries are mined at the stated height, as reported by ${hosts}`);
  const shielded = level1.filter((result) => result.shielded).length;
  io.out(`level 1: ${shielded} of ${entries.length} are fully shielded, in one pool with no transparent input or output, as reported by the same explorer`);
  io.out("level 1 does not show the amount or that a transaction belongs to Zatoll");
  if (chain) {
    const skipped = count(level2, "skipped");
    const due = entries.length - skipped;
    const matched = count(level2, "pass");
    const amountOnly = count(level2, "partial");
    passed &&= matched > 0 && matched + amountOnly === due;
    io.out(`level 2: ${matched} of ${due} testnet calls have the stated amount and memo, read with our viewing key`);
    if (amountOnly > 0) {
      io.out(`level 2: ${amountOnly} matched by amount only, with no memo on chain, so the link to the callId was NOT checked`);
    }
    if (skipped > 0) io.out(`level 2: ${skipped} not decrypted here, so their amounts and memos were NOT checked`);
  } else {
    io.out("amounts, memos and recipients were NOT checked; that needs our viewing key (--decrypt, operator only)");
  }
  io.out(passed ? "result: every check that ran passed" : "result: NOT passed");
  return passed;
}

export async function auditCli(args: string[], io: CliIo): Promise<number> {
  const { values } = parseArgs({
    args,
    options: { decrypt: { type: "boolean", default: false }, file: { type: "string", default: "../docs/evidence.json" } },
  });
  const evidence = await readEvidence(path.resolve(process.cwd(), values.file), "nothing was checked");
  // getChainClient reads the server's wallet; the audit has its own watch-only wallet
  const chain = values.decrypt ? zecdClient(zecdAuditConfig(), "test") : null;
  return (await runAudit(evidence, chain, io)) ? 0 : 1;
}

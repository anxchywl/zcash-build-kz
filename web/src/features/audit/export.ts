import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import sampleOrder from "../../../fixtures/overpay/order-delivered.json";
import { CallSchema, listTopups, refreshCall, type Call, type Topup } from "@/features/payments";
import { env } from "@/lib/env";
import { lookupTx } from "./check";
import type { CliIo } from "./index";
import { EvidenceSchema, type Evidence, type EvidenceEntry } from "./schema";

/** The store does not keep a top-up's height, so the caller looks it up; null while not mined. */
export type TopupWithHeight = Topup & { height: number | null };
export type Skipped = { kind: "call" | "topup"; id: string; reason: string };

const USAGE = "usage: npm run evidence -- --calls <callId,callId> (only calls the team paid itself)";

function callEntry(call: Call): EvidenceEntry | string {
  const { status, txids, height, paidZat, seenAt } = call.payment;
  if (call.servedAt === null) return "not served yet";
  if (status !== "confirmed" || height === null) return `payment is "${status}", not confirmed in a block`;
  // the store keeps one height and one total per call, not one per transaction
  if (txids.length !== 1) return `paid by ${txids.length} transactions, an entry describes exactly one`;
  // a really paid call can still be answered by the Overpay fixture, whose order never existed
  const orderId = call.result?.overpayOrderId ?? null;
  return {
    kind: "call",
    network: call.network,
    txid: txids[0],
    height,
    amountZat: paidZat,
    memo: call.memo,
    callId: call.id,
    overpayOrderId: orderId === sampleOrder.data.id ? null : orderId,
    seenAfterSeconds: seenAt === null ? null : Math.max(0, seenAt - call.createdAt),
    fundedByCallIds: [],
    at: call.servedAt,
  };
}

function topupEntry(topup: TopupWithHeight, exportedMainCalls: Set<string | null>): EvidenceEntry | string {
  const { network, txid, height, amountZat, at, fundedByCallIds = [] } = topup;
  if (height === null) return "not mined";
  const missing = fundedByCallIds.find((id) => !exportedMainCalls.has(id));
  if (missing) return `funded by call ${missing}, which is not an exported mainnet call`;
  return {
    kind: "topup",
    network,
    txid,
    height,
    amountZat,
    memo: null,
    callId: null,
    overpayOrderId: null,
    seenAfterSeconds: null,
    fundedByCallIds,
    at,
  };
}

/**
 * Evidence for the given calls and top-ups; pass only calls the team paid itself. What cannot be
 * stated truthfully is left out and listed in `skipped` with the reason.
 */
export function buildEvidence(
  calls: Call[],
  topups: TopupWithHeight[],
  now: number,
): { evidence: Evidence; skipped: Skipped[] } {
  const skipped: Skipped[] = [];
  const entries: EvidenceEntry[] = [];
  for (const call of calls) {
    const entry = callEntry(call);
    if (typeof entry === "string") skipped.push({ kind: "call", id: call.id, reason: entry });
    else entries.push(entry);
  }
  const mainCalls = new Set(entries.filter((entry) => entry.network === "main").map((entry) => entry.callId));
  for (const topup of topups) {
    const entry = topupEntry(topup, mainCalls);
    if (typeof entry === "string") skipped.push({ kind: "topup", id: topup.txid, reason: entry });
    else entries.push(entry);
  }
  return { evidence: EvidenceSchema.parse({ generatedAt: now, entries }), skipped };
}

function readCallIds(args: string[]): string[] {
  const { values } = parseArgs({ args, options: { calls: { type: "string" } } });
  const ids = [...new Set((values.calls ?? "").split(",").map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) throw new Error(USAGE);
  const bad = ids.find((id) => !CallSchema.shape.id.safeParse(id).success);
  if (bad) throw new Error(`"${bad}" is not a call id. ${USAGE}`);
  return ids;
}

async function withHeight(topup: Topup, fetchImpl: typeof fetch): Promise<TopupWithHeight> {
  const tx = await lookupTx(topup.network, topup.txid, fetchImpl);
  if (tx.state === "unknown") throw new Error(`could not look up top-up ${topup.txid}: ${tx.reason}; nothing was written`);
  return { ...topup, height: tx.state === "mined" ? tx.height : null };
}

/** Reads the payment from the chain first; a call of the other network comes back as stored. */
async function freshCall(id: string): Promise<Call | null> {
  try {
    return await refreshCall(id);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`could not refresh call ${id} from the chain: ${reason}; nothing was written`, { cause: err });
  }
}

/** Writes docs/evidence.json from the call store, or nothing at all when a named call cannot go in. */
export async function evidenceCli(args: string[], io: CliIo): Promise<number> {
  const ids = readCallIds(args);
  if (env().CHAIN_SOURCE !== "zecd") {
    throw new Error("CHAIN_SOURCE is fixture: calls made in this mode are simulated and are never evidence");
  }
  const calls: Call[] = [];
  let refused = false;
  for (const id of ids) {
    const call = await freshCall(id);
    if (call) calls.push(call);
    else {
      io.err(`call ${id}: not in the call store`);
      refused = true;
    }
  }
  const topups: TopupWithHeight[] = [];
  for (const topup of await listTopups()) topups.push(await withHeight(topup, io.fetch));
  const { evidence, skipped } = buildEvidence(calls, topups, Math.floor(Date.now() / 1000));
  for (const { kind, id, reason } of skipped) {
    io.err(`${kind === "call" ? `call ${id}` : `top-up ${id} left out`}: ${reason}`);
    refused ||= kind === "call";
  }
  if (refused) {
    const stale = calls.find(({ id, network }) => network !== env().ZCASH_NETWORK && skipped.some((s) => s.id === id));
    if (stale) io.err(`call ${stale.id} was not refreshed; run once with ZCASH_NETWORK=${stale.network} to refresh it`);
    io.err("nothing was written: every call in --calls must be served and confirmed by one transaction");
    return 1;
  }
  const file = path.resolve(process.cwd(), "../docs/evidence.json");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(evidence, null, 2)}\n`);
  io.out(`wrote ${evidence.entries.length} entries to ${file}`);
  io.out("top-up heights come from the block explorer, everything else from the call store");
  io.out("next: npm run audit:payments");
  return 0;
}

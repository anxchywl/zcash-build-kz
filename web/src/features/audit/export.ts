import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import sampleOrder from "../../../fixtures/overpay/order-delivered.json";
import { CallSchema, listTopups, refreshCall, type Call, type Topup } from "@/features/payments";
import { env } from "@/lib/env";
import { getChainClient, type ChainClient, type Network } from "@/lib/zcash";
import { checkMined, provePaid } from "./check";
import { lookupTx } from "./explorer";
import type { CliIo } from "./index";
import { parseEvidence, readEvidence, type Evidence, type EvidenceEntry } from "./schema";

/** The store does not keep a top-up's height, so the caller looks it up; null while not mined. */
export type TopupWithHeight = Topup & { height: number | null };
export type Skipped = { kind: "call" | "topup"; id: string; reason: string };

const USAGE = "usage: npm run evidence -- --calls <callId,callId> [--file <path>] (only calls the team paid itself, on the network in ZCASH_NETWORK)";
const NOTHING_WRITTEN = "nothing was written";

function callEntry(call: Call): EvidenceEntry | string {
  const { status, txids, height, paidZat, seenAt } = call.payment;
  if (call.servedAt === null) return "not served yet";
  if (status !== "confirmed" || height === null) return `payment is "${status}", not confirmed in a block`;
  // the store keeps one height and one total per call, not one per transaction
  if (txids.length !== 1) return `paid by ${txids.length} transactions, an entry describes exactly one`;
  // the live Overpay client always returns an order id; the fixture client returns the sample's
  const orderId = call.result?.overpayOrderId;
  if (!orderId) return "no Overpay order answered it, and an entry names one";
  if (orderId === sampleOrder.data.id) return "answered by Overpay fixture data, not by a real order";
  return {
    kind: "call",
    network: call.network,
    txid: txids[0],
    height,
    amountZat: paidZat,
    memo: call.memo,
    callId: call.id,
    overpayOrderId: orderId,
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
 * stated truthfully is left out and listed in `skipped` with the reason. The memo is the one we
 * asked for; `provePaid` replaces it with the one on chain.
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
  return { evidence: parseEvidence({ generatedAt: now, entries }, "the export", NOTHING_WRITTEN), skipped };
}

/** The default is docs/ of the repository. A missing folder stops the run: in a container it would be lost. */
function readArgs(args: string[]): { ids: string[]; file: string } {
  const { values } = parseArgs({ args, options: { calls: { type: "string" }, file: { type: "string", default: "../docs/evidence.json" } } });
  const ids = [...new Set((values.calls ?? "").split(",").map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) throw new Error(USAGE);
  const bad = ids.find((id) => !CallSchema.shape.id.safeParse(id).success);
  if (bad) throw new Error(`"${bad}" is not a call id. ${USAGE}`);
  const file = path.resolve(process.cwd(), values.file);
  if (!existsSync(path.dirname(file))) {
    throw new Error(`there is no folder ${path.dirname(file)}, for example inside the app container. Copy docs/evidence.json to web/ and pass --file evidence.json; ${NOTHING_WRITTEN}`);
  }
  return { ids, file };
}

async function withHeight(topup: Topup, fetchImpl: typeof fetch): Promise<TopupWithHeight> {
  const tx = await lookupTx(topup.network, topup.txid, fetchImpl);
  if (tx.state === "unknown") throw new Error(`could not look up top-up ${topup.txid}: ${tx.reason}; ${NOTHING_WRITTEN}`);
  return { ...topup, height: tx.state === "mined" ? tx.height : null };
}

async function freshCall(id: string): Promise<Call | null> {
  try {
    return await refreshCall(id);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`could not refresh call ${id} from the chain: ${reason}; ${NOTHING_WRITTEN}`, { cause: err });
  }
}

/** refreshCall may answer from the store without a chain read, so each call is checked again here. */
async function prove(entries: EvidenceEntry[], calls: Call[], chain: ChainClient) {
  const proven: EvidenceEntry[] = [];
  const problems: string[] = [];
  for (const stated of entries) {
    const call = calls.find(({ id }) => id === stated.callId);
    if (!call) {
      proven.push(stated); // a top-up: it leaves our wallet, and its height came from the explorer
      continue;
    }
    const { entry, result } = await provePaid(stated, chain, call.address);
    if (result.status === "pass") proven.push(entry);
    else problems.push(`call ${call.id}: ${result.detail}`);
  }
  return { proven, problems };
}

/** One run reads one network's wallet. The other network's entries stay if they are still mined. */
async function keepOtherNetwork(file: string, network: Network, fetchImpl: typeof fetch): Promise<EvidenceEntry[]> {
  if (!existsSync(file)) return [];
  const kept = (await readEvidence(file, NOTHING_WRITTEN)).entries.filter((entry) => entry.network !== network);
  for (const entry of kept) {
    const { status, detail } = await checkMined(entry, fetchImpl);
    if (status !== "pass") throw new Error(`cannot keep the entry ${entry.txid} of ${file}: ${detail}; ${NOTHING_WRITTEN}`);
  }
  return kept;
}

/**
 * Replaces the entries of ZCASH_NETWORK in the evidence file with the named calls and that
 * network's top-ups, or writes nothing at all when a named call cannot be proven.
 */
export async function evidenceCli(args: string[], io: CliIo): Promise<number> {
  const { ids, file } = readArgs(args);
  const { CHAIN_SOURCE, ZCASH_NETWORK: network } = env();
  if (CHAIN_SOURCE !== "zecd") {
    throw new Error("CHAIN_SOURCE is fixture: calls made in this mode are simulated and are never evidence");
  }
  const problems: string[] = [];
  const calls: Call[] = [];
  for (const id of ids) {
    const call = await freshCall(id);
    if (!call) problems.push(`call ${id}: not in the call store`);
    else if (call.network !== network) {
      problems.push(`call ${id}: on the other network, export it in its own run with ZCASH_NETWORK=${call.network}`);
    } else calls.push(call);
  }
  const topups: TopupWithHeight[] = [];
  for (const topup of await listTopups()) {
    if (topup.network === network) topups.push(await withHeight(topup, io.fetch));
  }
  const now = Math.floor(Date.now() / 1000);
  const { evidence, skipped } = buildEvidence(calls, topups, now);
  for (const { kind, id, reason } of skipped) {
    if (kind === "call") problems.push(`call ${id}: ${reason}`);
    else io.err(`top-up ${id} left out: ${reason}`);
  }
  const { proven, problems: unproven } = await prove(evidence.entries, calls, getChainClient());
  problems.push(...unproven);
  if (problems.length > 0) {
    problems.forEach((problem) => io.err(problem));
    io.err(`${NOTHING_WRITTEN}: every call in --calls must be proven`);
    return 1;
  }

  const kept = await keepOtherNetwork(file, network, io.fetch);
  const entries = network === "test" ? [...proven, ...kept] : [...kept, ...proven];
  const checked = parseEvidence({ generatedAt: now, entries }, "the export", NOTHING_WRITTEN);
  await writeFile(file, `${JSON.stringify(checked, null, 2)}\n`);
  io.out(`wrote ${entries.length} entries to ${file}`);
  for (const { kind, callId, memo } of proven) {
    if (kind === "call" && memo === null) io.out(`note: call ${callId} was paid with no memo on chain, its entry says memo null`);
  }
  io.out(`network ${network}: ${proven.length} written, calls checked against our wallet, top-up heights from the explorer`);
  if (kept.length > 0) io.out(`other network: ${kept.length} kept from the old file, only their height was checked again`);
  else io.out("other network: no entries found in the old file, so this file holds one network only");
  io.out(`next: npm run audit:payments -- --file ${file}`);
  return 0;
}

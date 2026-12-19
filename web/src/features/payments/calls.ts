import { randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { getChainClient } from "@/lib/zcash";
import {
  CallOperatorSchema,
  CallPublicSchema,
  CallResultSchema,
  CallSchema,
  TopupSchema,
  type Call,
  type CallOperator,
  type CallPublic,
  type CallResult,
  type Topup,
} from "./schema";
import { readStore, writeStore } from "./store";

const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const ID_LENGTH = 12;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export type CreateCallInput = Pick<Call, "route" | "amountZat" | "requestHash" | "minConfirmations"> & {
  ttlSeconds: number;
};

function newCallId(): string {
  // bytes from 252 up would make the first letters of the alphabet more likely
  const usable = 256 - (256 % ID_ALPHABET.length);
  let id = "";
  while (id.length < ID_LENGTH) {
    for (const byte of randomBytes(ID_LENGTH)) {
      if (byte < usable && id.length < ID_LENGTH) id += ID_ALPHABET[byte % ID_ALPHABET.length];
    }
  }
  return id;
}

function assertPositiveInt(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0) throw new RangeError(`${name} must be a positive integer`);
}

export async function createCall(input: CreateCallInput): Promise<Call> {
  assertPositiveInt("amountZat", input.amountZat);
  assertPositiveInt("ttlSeconds", input.ttlSeconds);
  const id = newCallId();
  const address = await getChainClient().newAddress();
  const createdAt = Math.floor(Date.now() / 1000);
  const call = CallSchema.parse({
    id,
    route: input.route,
    network: env().ZCASH_NETWORK,
    address,
    amountZat: input.amountZat,
    memo: `z402:${id}`,
    requestHash: input.requestHash,
    minConfirmations: input.minConfirmations,
    createdAt,
    expiresAt: createdAt + input.ttlSeconds,
    payment: {
      status: "requested",
      paidZat: 0,
      txids: [],
      seenAt: null,
      confirmedAt: null,
      height: null,
      late: false,
    },
    servedAt: null,
    result: null,
  });
  await writeStore((store) => void store.calls.push(call));
  return call;
}

export async function getCall(id: string): Promise<Call | null> {
  return (await readStore()).calls.find((call) => call.id === id) ?? null;
}

export function isPaid({ payment, amountZat, minConfirmations }: Call): boolean {
  if (payment.paidZat < amountZat) return false;
  return payment.status === "confirmed" || (payment.status === "seen" && minConfirmations === 0);
}

/** True once the model output was deleted, PURGE_AFTER_HOURS after the call was served. */
export function isPurged({ servedAt, result }: Call): boolean {
  return servedAt !== null && result?.output === "";
}

/** Stores the result once. Later calls return the stored call with its first result. */
export async function markServed(id: string, result: CallResult): Promise<Call> {
  const parsed = CallResultSchema.parse(result);
  return writeStore((store) => {
    const call = store.calls.find((c) => c.id === id);
    if (!call) throw new Error(`call ${id} not found`);
    if (call.servedAt === null) {
      call.servedAt = Math.floor(Date.now() / 1000);
      call.result = parsed;
    }
    return call;
  });
}

/** Newest first. */
export async function listCalls({ limit = DEFAULT_LIMIT }: { limit?: number } = {}): Promise<Call[]> {
  assertPositiveInt("limit", limit);
  const { calls } = await readStore();
  return calls.reverse().slice(0, Math.min(limit, MAX_LIMIT));
}

/** Refuses the txid of any stored call: that money came in, so it cannot be the top-up. */
export async function recordTopup(topup: Topup): Promise<void> {
  const parsed = TopupSchema.parse(topup);
  await writeStore(({ calls, topups }) => {
    if (calls.some(({ payment }) => payment.txids.includes(parsed.txid))) {
      throw new Error(`txid ${parsed.txid} paid a call, it is not a top-up`);
    }
    topups.push(parsed);
  });
}

/** Newest first. */
export async function listTopups(): Promise<Topup[]> {
  return (await readStore()).topups.reverse();
}

/** For the operator view only: still holds the address, memo and txids. */
export function toOperator(call: Call): CallOperator {
  return CallOperatorSchema.parse(call);
}

/** For anyone with the call id: no address, memo, txids or block height. */
export function toPublic(call: Call): CallPublic {
  return CallPublicSchema.parse(call);
}

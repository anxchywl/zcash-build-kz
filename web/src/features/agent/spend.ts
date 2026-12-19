import { z } from "zod";
import type { ZecdConfig } from "@/lib/env";
import { addressNetwork, assertMemo, ChainRpcError, ChainUnavailableError, formatZec, parseZec } from "@/lib/zcash";

export type SendRequest = {
  address: string;
  amountZat: number;
  memo: string;
  /** Aborting it before the wallet is asked to pay rejects with NotSentError. Later it has no effect. */
  signal?: AbortSignal;
};

export interface SpendClient {
  /**
   * Pays once and resolves with the txid. ChainRpcError and ChainUnavailableError mean nothing was
   * sent; any other rejection means the payment may have gone out, so never send again on it.
   */
  send(req: SendRequest): Promise<{ txid: string }>;
}

export type NoteCount = { spendable: number; waiting: number };

export interface ZecdWallet extends SpendClient {
  /** Resolves once shielded notes worth needZat can be spent. Sends nothing. */
  waitForNotes(needZat: number): Promise<void>;
  /** Splits the spendable shielded balance into equal notes, each worth at least minNoteZat. */
  split(count: number, minNoteZat: number): Promise<{ txid: string; noteZat: number }>;
}

/** zecd may have sent the payment, but we did not learn the txid. */
export class PaymentUncertainError extends Error {
  constructor(opid: string | null, reason: string) {
    super(`the payment may have gone out (${opid ?? "no operation id"}): ${reason}`);
  }
}

/** We stopped before the wallet was asked to pay. */
export class NotSentError extends ChainUnavailableError {}

/** The wallet has the funds, but they were still waiting for confirmations at the timeout. */
export class NotesPendingError extends ChainRpcError {}

/** ZIP-317 fee of a send with one payment and one change output. */
export const CALL_FEE_ZAT = 10_000;
export const MIN_SPLIT = 2;
/** zecd allows 50 actions in one transaction and change takes one of them. */
export const MAX_SPLIT = 49;

const ACTION_FEE_ZAT = 5000;
const SPLIT_CHANGE_ZAT = 10_000;
// smaller notes, such as the change of a split, cannot pay for anything and are left out
const MIN_NOTE_ZAT = 20_000;
const RPC_TIMEOUT_MS = 10_000;
// ZIP-315 depths in zecd: 3 for our own outputs (spike 1 needed 3 or 4), 10 for everyone else's
const OWN_DEPTH = 4;
const FOREIGN_DEPTH = 10;
const WALLET_ERROR = -4;
const INSUFFICIENT_FUNDS = -6;
const TESTNET_FAUCET = "https://faucet.testnet.valargroup.dev";

const RpcErrorSchema = z.object({ code: z.number(), message: z.string() });
const RpcReplySchema = z.object({ result: z.unknown(), error: RpcErrorSchema.nullish() });
const OperationSchema = z.object({
  id: z.string(),
  status: z.enum(["queued", "executing", "cancelled", "failed", "success"]),
  result: z.object({ txid: z.string().regex(/^[0-9a-f]{64}$/) }).optional(),
  error: RpcErrorSchema.optional(),
});
const UnspentSchema = z.array(
  z.object({ txid: z.string(), amount: z.number(), confirmations: z.number().int(), pool: z.string() }),
);
const HistorySchema = z.array(z.object({ txid: z.string(), category: z.string() }));

export type SpendOptions = {
  pollMs?: number;
  /** Limit for each wait: for a spendable note, and for zecd to finish a send. */
  timeoutMs?: number;
  fetch?: typeof fetch;
  /** Called with the first note count and again whenever it changes. */
  onNotes?: (count: NoteCount) => void;
};

type Output = { address: string; amount: string; memo?: string };

const stopIfCancelled = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new NotSentError("the request was cancelled");
};
const sum = (values: number[]) => values.reduce((total, zat) => total + zat, 0);

/** Spends shielded notes of the wallet named in cfg, on whatever network that zecd runs. */
export function zecdSpendClient(cfg: ZecdConfig, opts: SpendOptions = {}): ZecdWallet {
  const { pollMs = 1000, timeoutMs = 120_000, fetch: fetchImpl = fetch, onNotes } = opts;
  const authorization = "Basic " + Buffer.from(`${cfg.user}:${cfg.password}`).toString("base64");
  const sleep = () => new Promise((resolve) => setTimeout(resolve, pollMs));
  let ownAddress: string | undefined;
  let reported = "";

  async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
    let res: Response;
    try {
      res = await fetchImpl(`${cfg.rpcUrl}/wallet/${cfg.wallet}`, {
        method: "POST",
        headers: { "content-type": "text/plain", authorization },
        body: JSON.stringify({ jsonrpc: "1.0", id: method, method, params }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      });
    } catch {
      throw new ChainUnavailableError("zecd is not reachable");
    }
    if (res.status === 401 || res.status === 403) throw new ChainUnavailableError("zecd rejected the RPC credentials");
    const reply = RpcReplySchema.safeParse(await res.json().catch(() => null));
    if (!reply.success) throw new ChainUnavailableError(`zecd answered ${res.status} without JSON-RPC`);
    if (reply.data.error) throw new ChainRpcError(reply.data.error.code, reply.data.error.message);
    return reply.data.result;
  }

  async function read<T>(schema: z.ZodType<T>, method: string, params?: unknown[]): Promise<T> {
    const parsed = schema.safeParse(await rpc(method, params));
    if (!parsed.success) throw new ChainUnavailableError(`zecd answered ${method} in an unknown shape`);
    return parsed.data;
  }

  const newAddress = () => read(z.string().min(1), "getnewaddress");

  async function insufficientFunds(reason: string): Promise<ChainRpcError> {
    ownAddress ??= await newAddress();
    const faucet = addressNetwork(ownAddress) === "test" ? ` Get testnet ZEC at ${TESTNET_FAUCET}` : "";
    return new ChainRpcError(INSUFFICIENT_FUNDS, `the paying wallet has too little shielded ZEC: ${reason}.${faucet}`);
  }

  /** Waits until notes worth needZat are spendable and returns the values of all spendable notes. */
  async function spendableNotes(needZat: number, signal?: AbortSignal): Promise<number[]> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      stopIfCancelled(signal);
      const unspent = await read(UnspentSchema, "listunspent", [0]);
      const history = await read(HistorySchema, "listtransactions", ["*", 1000]);
      const own = new Set(history.filter((tx) => tx.category === "send").map((tx) => tx.txid));
      const shielded = unspent
        .filter((note) => note.pool === "orchard" || note.pool === "ironwood")
        .map((note) => ({
          zat: parseZec(note.amount.toFixed(8)),
          // zecd marks every note spendable, so judge by depth
          deep: note.confirmations >= (own.has(note.txid) ? OWN_DEPTH : FOREIGN_DEPTH),
        }))
        .filter((note) => note.zat >= MIN_NOTE_ZAT);
      const ready = shielded.filter((note) => note.deep).map((note) => note.zat);
      const count = { spendable: ready.length, waiting: shielded.length - ready.length };
      if (reported !== JSON.stringify(count)) onNotes?.(count);
      reported = JSON.stringify(count);
      if (sum(ready) >= needZat) return ready;

      const total = sum(shielded.map((note) => note.zat));
      if (total < needZat && unspent.some((note) => note.pool === "transparent")) {
        throw new ChainRpcError(INSUFFICIENT_FUNDS, "the paying wallet has only transparent funds left. Shield them first");
      }
      if (total < needZat) throw await insufficientFunds(`it needs ${formatZec(needZat)} and has ${formatZec(total)}`);
      if (Date.now() + pollMs > deadline) {
        throw new NotesPendingError(
          INSUFFICIENT_FUNDS,
          `not enough spendable notes after ${Math.round(timeoutMs / 1000)} s, funds still wait for confirmations. ` +
            "Nothing was paid. To pay calls back to back, split the wallet first: npm run agent -- --split 12",
        );
      }
      await sleep();
    }
  }

  async function submit(outputs: Output[], signal?: AbortSignal): Promise<string> {
    // paying from a unified address never touches transparent funds
    ownAddress ??= await newAddress();
    // the last moment at which stopping is still safe
    stopIfCancelled(signal);
    let result: unknown;
    try {
      result = await rpc("z_sendmany", [ownAddress, outputs, null, null, "FullPrivacy"]);
    } catch (err) {
      if (err instanceof ChainRpcError) throw err;
      // the request may have reached zecd even though its answer did not reach us
      throw new PaymentUncertainError(null, err instanceof Error ? err.message : "z_sendmany failed");
    }
    const opid = z.string().startsWith("opid-").safeParse(result);
    if (!opid.success) throw new PaymentUncertainError(null, "zecd answered z_sendmany without an operation id");
    return opid.data;
  }

  async function sendOnce(outputs: Output[], signal?: AbortSignal): Promise<string> {
    const opid = await submit(outputs, signal);
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      // zecd keeps working on the operation while we cannot reach it, so ask until the deadline
      const result = await rpc("z_getoperationstatus", [[opid]]).catch(() => null);
      if (result !== null) {
        const list = z.array(OperationSchema).safeParse(result);
        if (!list.success) throw new PaymentUncertainError(opid, "zecd answered with an unknown operation status");
        const op = list.data.find((o) => o.id === opid);
        if (!op) throw new PaymentUncertainError(opid, "zecd no longer knows this operation, it may have restarted");
        if (op.status === "success") {
          if (!op.result) throw new PaymentUncertainError(opid, "zecd reported success without a txid");
          return op.result.txid;
        }
        if (op.status === "failed" || op.status === "cancelled") {
          const { code, message } = op.error ?? { code: WALLET_ERROR, message: `zecd operation ${op.status}` };
          throw code === INSUFFICIENT_FUNDS ? await insufficientFunds(message) : new ChainRpcError(code, message);
        }
      }
      if (Date.now() + pollMs > deadline) throw new PaymentUncertainError(opid, "no final status from zecd in time");
      await sleep();
    }
  }

  return {
    async waitForNotes(needZat) {
      await spendableNotes(needZat);
    },

    async send({ address, amountZat, memo, signal }) {
      // zecd parses an amount string exactly, so no float is involved
      const output = { address, amount: formatZec(amountZat), memo: Buffer.from(assertMemo(memo)).toString("hex") };
      await spendableNotes(amountZat + CALL_FEE_ZAT, signal);
      return { txid: await sendOnce([output], signal) };
    },

    async split(count, minNoteZat) {
      if (!Number.isInteger(count) || count < MIN_SPLIT || count > MAX_SPLIT) {
        throw new RangeError(`the number of notes must be a whole number from ${MIN_SPLIT} to ${MAX_SPLIT}`);
      }
      const feeZat = (inputs: number) => ACTION_FEE_ZAT * Math.max(inputs, count + 1);
      const notes = await spendableNotes(count * minNoteZat + feeZat(0) + SPLIT_CHANGE_ZAT);
      // the rest goes to change, which zecd refuses to create when it is dust
      const noteZat = Math.floor((sum(notes) - feeZat(notes.length) - SPLIT_CHANGE_ZAT) / count);
      if (noteZat < minNoteZat) {
        throw await insufficientFunds(`${count} notes would hold ${formatZec(noteZat)} each, a call needs ${formatZec(minNoteZat)}`);
      }
      const outputs: Output[] = [];
      for (let i = 0; i < count; i++) outputs.push({ address: await newAddress(), amount: formatZec(noteZat) });
      return { txid: await sendOnce(outputs), noteZat };
    },
  };
}

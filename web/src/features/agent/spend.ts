import { z } from "zod";
import type { ZecdConfig } from "@/lib/env";
import { addressNetwork, assertMemo, ChainRpcError, ChainUnavailableError, formatZec } from "@/lib/zcash";

export type SendRequest = { address: string; amountZat: number; memo: string };

export interface SpendClient {
  /**
   * Pays once and resolves with the txid. ChainRpcError and ChainUnavailableError mean nothing was
   * sent; any other rejection means the payment may have gone out, so never send again on it.
   */
  send(req: SendRequest): Promise<{ txid: string }>;
}

/** zecd may have sent the payment, but we did not learn the txid. */
export class PaymentUncertainError extends Error {
  constructor(
    readonly opid: string | null,
    reason: string,
  ) {
    super(`the payment may have gone out (${opid ?? "no operation id"}): ${reason}`);
  }
}

const RPC_TIMEOUT_MS = 10_000;
const WALLET_ERROR = -4;
const INSUFFICIENT_FUNDS = -6;
const TESTNET_FAUCET = "https://faucet.testnet.valargroup.dev";

const RpcReplySchema = z.object({
  result: z.unknown(),
  error: z.object({ code: z.number(), message: z.string() }).nullish(),
});

const OperationSchema = z.object({
  id: z.string(),
  status: z.enum(["queued", "executing", "cancelled", "failed", "success"]),
  result: z.object({ txid: z.string().regex(/^[0-9a-f]{64}$/) }).optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
});
type Operation = z.infer<typeof OperationSchema>;

export type SpendOptions = { pollMs?: number; timeoutMs?: number; fetch?: typeof fetch };

function operationError(op: Operation, address: string): ChainRpcError {
  const { code, message } = op.error ?? { code: WALLET_ERROR, message: `zecd operation ${op.status}` };
  if (code !== INSUFFICIENT_FUNDS) return new ChainRpcError(code, message);
  const faucet = addressNetwork(address) === "test" ? ` Get testnet ZEC at ${TESTNET_FAUCET}` : "";
  return new ChainRpcError(
    code,
    `the paying wallet has too little spendable ZEC: ${message}. Received funds are spendable after 10 confirmations.${faucet}`,
  );
}

/** Pays from the wallet named in cfg, on whatever network that zecd runs. */
export function zecdSpendClient(cfg: ZecdConfig, opts: SpendOptions = {}): SpendClient {
  const { pollMs = 1000, timeoutMs = 120_000, fetch: fetchImpl = fetch } = opts;
  const authorization = "Basic " + Buffer.from(`${cfg.user}:${cfg.password}`).toString("base64");

  async function rpc(method: string, params: unknown[]): Promise<unknown> {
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

  async function submit(from: string, output: { address: string; amount: string; memo: string }): Promise<string> {
    let result: unknown;
    try {
      result = await rpc("z_sendmany", [from, [output]]);
    } catch (err) {
      if (err instanceof ChainRpcError) throw err;
      // the request may have reached zecd even though its answer did not reach us
      throw new PaymentUncertainError(null, err instanceof Error ? err.message : "z_sendmany failed");
    }
    const opid = z.string().startsWith("opid-").safeParse(result);
    if (!opid.success) throw new PaymentUncertainError(null, "zecd answered z_sendmany without an operation id");
    return opid.data;
  }

  /** null when zecd could not be asked this time; the operation itself keeps running. */
  async function readOperation(opid: string): Promise<Operation | null> {
    let result: unknown;
    try {
      result = await rpc("z_getoperationstatus", [[opid]]);
    } catch {
      return null;
    }
    const list = z.array(OperationSchema).safeParse(result);
    if (!list.success) throw new PaymentUncertainError(opid, "zecd answered with an unknown operation status");
    const op = list.data.find((o) => o.id === opid);
    if (!op) throw new PaymentUncertainError(opid, "zecd no longer knows this operation, it may have restarted");
    return op;
  }

  return {
    async send({ address, amountZat, memo }) {
      // zecd parses an amount string exactly, so no float is involved
      const output = { address, amount: formatZec(amountZat), memo: Buffer.from(assertMemo(memo)).toString("hex") };
      // also proves that zecd is up and the credentials work before anything can be spent
      const from = await rpc("getnewaddress", []);
      if (typeof from !== "string") throw new ChainUnavailableError("zecd gave no address to pay from");
      const opid = await submit(from, output);
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const op = await readOperation(opid);
        if (op?.status === "failed" || op?.status === "cancelled") throw operationError(op, address);
        if (op?.status === "success") {
          if (!op.result) throw new PaymentUncertainError(opid, "zecd reported success without a txid");
          return { txid: op.result.txid };
        }
        if (Date.now() + pollMs > deadline) throw new PaymentUncertainError(opid, "no final status from zecd in time");
        await new Promise((resolve) => setTimeout(resolve, pollMs));
      }
    },
  };
}

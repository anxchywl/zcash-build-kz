import { ChainRpcError, ChainUnavailableError } from "@/lib/zcash";

type SendRequest = {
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

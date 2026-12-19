import { env, zecdConfig } from "../env";
import { fixtureClient } from "./fixture-client";
import type { ChainStatus, IncomingTx, Source } from "./types";
import { zecdClient } from "./zecd-client";

export { ChainRpcError, ChainUnavailableError } from "./errors";

// The one interface every feature uses to read the chain. Features never call zecd directly.
// CHAIN_SOURCE=fixture (default, CI) serves recorded data; zecd reads testnet through a
// watch-only wallet, so the server can see payments but never spend.
export interface ChainClient {
  readonly source: Source;
  status(): Promise<ChainStatus>;
  /** A fresh diversified address of the watched wallet with an Orchard receiver only, one per call. */
  newAddress(): Promise<string>;
  /** Incoming shielded payments, oldest first as zecd returns them, without expired ones; height is null while in the mempool. */
  listIncoming(opts?: { address?: string; sinceHeight?: number }): Promise<IncomingTx[]>;
  getIncoming(txid: string): Promise<IncomingTx | null>;
}

export function getChainClient(): ChainClient {
  const { CHAIN_SOURCE, ZCASH_NETWORK } = env();
  return CHAIN_SOURCE === "zecd" ? zecdClient(zecdConfig(), ZCASH_NETWORK) : fixtureClient(ZCASH_NETWORK);
}

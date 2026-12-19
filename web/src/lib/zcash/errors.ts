/** The chain cannot be read right now (daemon down, wrong credentials, still syncing badly). */
export class ChainUnavailableError extends Error {}

/** zecd answered with a JSON-RPC error, for example -5 for an unknown transaction id. */
export class ChainRpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

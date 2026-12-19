import recorded from "../../../fixtures/chain/default.json";
import type { ChainClient } from "./chain";
import { FixtureFileSchema, type FixtureFile, type Network } from "./types";

// Serves fixtures/chain/*.json. Every value it returns carries source "fixture", and the UI must
// label it as recorded or synthetic data, never as a live payment.
export function fixtureClient(network: Network, file: unknown = recorded): ChainClient {
  const data: FixtureFile = FixtureFileSchema.parse(file);
  let next = 0;
  return {
    source: "fixture",
    async status() {
      return { ...data.status, network, source: "fixture" };
    },
    async newAddress() {
      const address = data.addresses[next % data.addresses.length];
      next++;
      return address;
    },
    async listIncoming(opts = {}) {
      return data.incoming.filter(
        (tx) =>
          (opts.address === undefined || tx.address === opts.address) &&
          (opts.sinceHeight === undefined || tx.height === null || tx.height >= opts.sinceHeight),
      );
    },
    async getIncoming(txid) {
      return data.incoming.find((tx) => tx.txid === txid) ?? null;
    },
  };
}

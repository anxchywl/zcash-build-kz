import { z } from "zod";

// One schema per entity; types come from the schema. Shapes follow what zecd's listtransactions
// returns, normalised. The core lane may extend them once S1 records real fixtures.
export const NetworkSchema = z.enum(["test", "main"]);
export type Network = z.infer<typeof NetworkSchema>;

export const SourceSchema = z.enum(["zecd", "fixture"]);
export type Source = z.infer<typeof SourceSchema>;

export const ChainStatusSchema = z.object({
  network: NetworkSchema,
  source: SourceSchema,
  tipHeight: z.number().int().nonnegative(),
  ready: z.boolean(),
});
export type ChainStatus = z.infer<typeof ChainStatusSchema>;

export const IncomingTxSchema = z.object({
  txid: z.string().regex(/^[0-9a-f]{64}$/),
  address: z.string().min(1),
  amountZat: z.number().int().nonnegative(),
  memo: z.string().nullable(),
  /** null while the transaction is only in the mempool */
  height: z.number().int().positive().nullable(),
  confirmations: z.number().int().nonnegative(),
  /** unix seconds when first seen, from the chain client */
  seenAt: z.number().int().positive(),
  /** unix seconds of the block that holds it, when the chain client knows */
  minedAt: z.number().int().positive().nullish(),
});
export type IncomingTx = z.infer<typeof IncomingTxSchema>;

export const FixtureFileSchema = z.object({
  /** "synthetic" until replaced by a recording from a real testnet run */
  recordedFrom: z.enum(["synthetic", "testnet"]),
  status: ChainStatusSchema.omit({ source: true }),
  addresses: z.array(z.string()).min(1),
  incoming: z.array(IncomingTxSchema),
});
export type FixtureFile = z.infer<typeof FixtureFileSchema>;

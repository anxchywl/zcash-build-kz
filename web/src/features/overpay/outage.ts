import { OverpayError } from "./errors";
import type { OverpayClient } from "./schema";

/** An old failure says nothing about now, so it stops counting by itself. */
const FRESH_MS = 30 * 60_000;

// On globalThis because Next.js can load this module once per route: the paid routes write, the health route reads.
const shared = globalThis as typeof globalThis & { z402ModelDownAt?: number };

/** True while our last order that says anything about the model service failed, less than 30 minutes ago. */
export function isModelDown(now = Date.now()): boolean {
  return shared.z402ModelDownAt !== undefined && now - shared.z402ModelDownAt < FRESH_MS;
}

/** Remembers how our own orders end. An error on our side, such as no credits, leaves the last outcome in place. */
export function watchOutages(client: OverpayClient): OverpayClient {
  return {
    ...client,
    async infer(input) {
      try {
        const result = await client.infer(input);
        shared.z402ModelDownAt = undefined;
        return result;
      } catch (err) {
        if (err instanceof OverpayError && err.serviceDown) shared.z402ModelDownAt = Date.now();
        throw err;
      }
    },
  };
}

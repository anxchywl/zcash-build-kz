import { createHash } from "node:crypto";
import { OverpayCreditsError, OverpayOutputError, OverpayTimeoutError } from "./errors";
import type { InferInput, InferResult } from "./schema";

/** What happened to the request that places an order. */
export type Sent = {
  /** Overpay repeated its first answer to this key and placed nothing. */
  replayed: boolean;
  /** Overpay answered with an order that is paid. */
  accepted: boolean;
};
type PlaceOrder = (input: InferInput, deadline: number, key: string | undefined, sent: Sent) => Promise<InferResult>;

/** A hash, because the call id is in the public receipt link and Overpay has no need to know it. */
function keyFor({ callId, model, prompt }: InferInput, attempt: number): string {
  return createHash("sha256").update(JSON.stringify([callId, model, prompt, attempt])).digest("hex");
}

/** True when this key can never give an answer. After a timeout or a lost connection the order may still be running. */
function isOver(err: unknown, { replayed, accepted }: Sent): boolean {
  if (err instanceof OverpayOutputError || err instanceof OverpayCreditsError) return true;
  return replayed && !accepted && !(err instanceof OverpayTimeoutError);
}

/**
 * Sends an Idempotency-Key per paid call, so a retry picks up the order that is already placed. Overpay repeats its
 * first answer to a key for 24 hours, a rejected order too, so a key that is over makes way for the next one.
 */
export function oncePerCall(place: PlaceOrder) {
  // lost on a restart: the old keys are then replayed one by one until the first that is not over
  const attempts = new Map<string, number>();

  return async (input: InferInput, deadline: number): Promise<InferResult> => {
    const { callId } = input;
    if (callId === undefined) return place(input, deadline, undefined, { replayed: false, accepted: false });
    for (;;) {
      const attempt = attempts.get(callId) ?? 1;
      const sent: Sent = { replayed: false, accepted: false };
      try {
        const result = await place(input, deadline, keyFor(input, attempt), sent);
        attempts.delete(callId);
        return result;
      } catch (err) {
        if (!isOver(err, sent)) throw err;
        attempts.set(callId, attempt + 1);
        if (!sent.replayed) throw err;
      }
    }
  };
}

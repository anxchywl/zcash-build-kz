import { z } from "zod";
import { CallSchema, TopupSchema, type Call, type Topup } from "@/features/payments";
import { env } from "@/lib/env";
import seed from "../../fixtures/api/calls-seed.json";

// Synthetic calls so every screen has rows in fixture mode without a daemon. Never used
// when CHAIN_SOURCE=zecd. The UI labels fixture data as such.
const parsed = z.object({ calls: z.array(CallSchema), topups: z.array(TopupSchema) }).parse(seed);

/** The seed calls in fixture mode, else none. */
export function fixtureSeed(): Call[] {
  return env().CHAIN_SOURCE === "fixture" ? parsed.calls : [];
}

/** Stored top-ups plus the seed top-up in fixture mode. */
export function withSeedTopups(stored: Topup[]): Topup[] {
  return env().CHAIN_SOURCE === "fixture" ? [...stored, ...parsed.topups] : stored;
}

/** Store calls first, then seed calls whose id the store does not hold: the store wins. */
export function withSeed(stored: Call[]): Call[] {
  const ids = new Set(stored.map((c) => c.id));
  return [...stored, ...fixtureSeed().filter((c) => !ids.has(c.id))];
}

/** The seed call with this id in fixture mode, else null. */
export function seedCall(id: string): Call | null {
  return fixtureSeed().find((c) => c.id === id) ?? null;
}

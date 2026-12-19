import type { CallPublic } from "@/features/payments";
import type { ChainStatus } from "@/lib/zcash";

const TIMEOUT_MS = 15_000;
const CALL_ID = /^[a-z0-9]{12}$/;

export type LoadedCall =
  | { state: "ready"; call: CallPublic }
  | { state: "unknown" }
  | { state: "failed"; reason: "chain" | "network" };

export type ChainSource = Pick<ChainStatus, "source" | "network"> | "unavailable";

const get = (url: string) => fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });

export async function loadCall(id: string): Promise<LoadedCall> {
  if (!CALL_ID.test(id)) return { state: "unknown" };
  try {
    const res = await get(`/api/calls/${id}`);
    if (res.status === 404) return { state: "unknown" };
    if (!res.ok) return { state: "failed", reason: res.status === 503 ? "chain" : "network" };
    return { state: "ready", call: (await res.json()) as CallPublic };
  } catch {
    return { state: "failed", reason: "network" };
  }
}

export async function loadSource(): Promise<ChainSource> {
  try {
    // a syncing wallet answers 503 and still names its source
    const body = (await (await get("/api/health")).json()) as { chain?: ChainStatus };
    return body.chain ?? "unavailable";
  } catch {
    return "unavailable";
  }
}

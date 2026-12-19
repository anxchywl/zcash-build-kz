import { getCall } from "./calls";
import type { Call } from "./schema";

/** Returns the stored call. core-2 replaces this with a chain read. */
export async function refreshCall(id: string): Promise<Call | null> {
  return getCall(id);
}

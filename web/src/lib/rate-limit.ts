import { isIP } from "node:net";

export type RateLimiter = { hit(key: string, nowMs?: number): boolean; reset(): void };

const MAX_KEYS = 10_000;

/**
 * In-memory sliding window per key. Resets on restart; one process only.
 * At maxKeys a new key evicts the stalest key that still has quota. A key at its limit goes
 * only when every key is at its limit: refusing new keys then would lock out every new client.
 */
export function createRateLimiter(options: { limit: number; windowMs: number; maxKeys?: number }): RateLimiter {
  const { limit, windowMs, maxKeys = MAX_KEYS } = options;
  // Ordered by last accepted hit, so expired keys are always at the front.
  const hits = new Map<string, number[]>();

  function dropExpired(cutoff: number): void {
    for (const [key, times] of hits) {
      if (times[times.length - 1] > cutoff) return;
      hits.delete(key);
    }
  }

  function evictOne(cutoff: number): void {
    let victim = hits.keys().next().value;
    for (const [key, times] of hits) {
      if (times.length < limit || times[0] <= cutoff) {
        victim = key;
        break;
      }
    }
    if (victim !== undefined) hits.delete(victim);
  }

  return {
    /** Records a hit and returns false when the key is over the limit. */
    hit(key, nowMs = Date.now()) {
      const cutoff = nowMs - windowMs;
      dropExpired(cutoff);
      const recent = (hits.get(key) ?? []).filter((at) => at > cutoff);
      if (recent.length >= limit) return false;
      recent.push(nowMs);
      if (!hits.delete(key) && hits.size >= maxKeys) evictOne(cutoff);
      hits.set(key, recent);
      return true;
    },
    reset() {
      hits.clear();
    },
  };
}

/**
 * Right-most x-forwarded-for entry: the one our single Caddy adds. Entries to its left and
 * x-real-ip come from the client. Anything but an IP there puts the request in one shared bucket.
 */
export function clientIp(req: Request): string {
  const last = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  return isIP(last) ? last : "unknown";
}

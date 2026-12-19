/** In-memory sliding window per key. Resets on restart; one process only. */
export type RateLimiter = { hit(key: string, nowMs?: number): boolean; reset(): void };

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    /** Records a hit and returns false when the key is over the limit. */
    hit(key, nowMs = Date.now()) {
      const recent = (hits.get(key) ?? []).filter((at) => at > nowMs - windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(nowMs);
      hits.set(key, recent);
      return true;
    },
    reset() {
      hits.clear();
    },
  };
}

/** First hop of x-forwarded-for, else x-real-ip, else one shared bucket. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "unknown";
}

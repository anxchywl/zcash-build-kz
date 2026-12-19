import { describe, expect, it } from "vitest";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

const ipOf = (headers: Record<string, string>) => clientIp(new Request("http://localhost/", { headers }));

describe("clientIp", () => {
  it("uses the right-most entry, so forged entries change nothing", () => {
    expect(ipOf({ "x-forwarded-for": "203.0.113.7" })).toBe("203.0.113.7");
    expect(ipOf({ "x-forwarded-for": "1.1.1.1, 2.2.2.2 ,203.0.113.7 " })).toBe("203.0.113.7");
    expect(ipOf({ "x-forwarded-for": "1.1.1.1, 2001:db8::7" })).toBe("2001:db8::7");
  });

  it("joins repeated headers and still uses the last one", () => {
    const headers = new Headers([["x-forwarded-for", "1.1.1.1"], ["x-forwarded-for", "203.0.113.7"]]);
    expect(clientIp(new Request("http://localhost/", { headers }))).toBe("203.0.113.7");
  });

  it.each(["", " ", ",", "1.1.1.1,", "1.1.1.1, ", "1.1.1.1, unknown", "1.1.1.1, 999.1.1.1", "1.1.1.1:80"])(
    "puts a malformed header %j in the shared bucket, never on a forged entry",
    (value) => expect(ipOf({ "x-forwarded-for": value })).toBe("unknown"),
  );

  it("ignores x-real-ip, which Caddy passes through from the client", () => {
    expect(ipOf({})).toBe("unknown");
    expect(ipOf({ "x-real-ip": "1.1.1.1" })).toBe("unknown");
  });
});

describe("createRateLimiter", () => {
  it("allows the limit per sliding window, and refused hits do not extend it", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 100 });
    expect([0, 50, 60, 99].map((at) => limiter.hit("a", at))).toEqual([true, true, false, false]);
    expect([100, 101, 150].map((at) => limiter.hit("a", at))).toEqual([true, false, true]);
  });

  it("evicts the stalest key with quota left and keeps limited keys", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, maxKeys: 3 });
    limiter.hit("limited", 0);
    limiter.hit("limited", 1);
    limiter.hit("stale", 2);
    limiter.hit("fresh", 3);
    expect(limiter.hit("new", 4)).toBe(true);
    expect(limiter.hit("limited", 5)).toBe(false);
    // "fresh" kept its first hit, so it has one left; "stale" would have started over.
    expect([limiter.hit("fresh", 6), limiter.hit("fresh", 7)]).toEqual([true, false]);
  });

  it("a flood of one-hit keys past the default cap never resets a limited key", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
    limiter.hit("limited", 0);
    limiter.hit("limited", 0);
    for (let i = 0; i < 25_000; i++) limiter.hit(`flood-${i}`, 1);
    expect(limiter.hit("limited", 2)).toBe(false);
  });

  it("holds at most 10000 keys: the stalest is forgotten by the 10001st", () => {
    const fill = (keys: number) => {
      const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
      for (let i = 0; i < keys; i++) limiter.hit(`key-${i}`, 0);
      return [limiter.hit("key-0", 1), limiter.hit("key-0", 1)];
    };
    expect(fill(10_000)).toEqual([true, false]);
    expect(fill(10_001)).toEqual([true, true]);
  });

  it("when every key is limited, a new key is served and only the oldest is dropped", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, maxKeys: 3 });
    ["a", "b", "c"].forEach((key, at) => limiter.hit(key, at));
    expect(limiter.hit("new", 3)).toBe(true);
    expect([limiter.hit("b", 4), limiter.hit("c", 4), limiter.hit("new", 4)]).toEqual([false, false, false]);
    expect(limiter.hit("a", 5)).toBe(true);
  });

  it("drops expired keys first, so they cost no live key its place", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 100, maxKeys: 3 });
    limiter.hit("live", 0);
    limiter.hit("old-1", 10);
    limiter.hit("old-2", 10);
    limiter.hit("live", 90);
    expect(limiter.hit("new-1", 120)).toBe(true);
    expect(limiter.hit("new-2", 120)).toBe(true);
    expect([limiter.hit("live", 121), limiter.hit("live", 122)]).toEqual([true, false]);
  });
});

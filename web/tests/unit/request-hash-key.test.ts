import { afterEach, describe, expect, it, vi } from "vitest";

const load = async () => (await import("@/lib/env")).requestHashKey;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("requestHashKey", () => {
  it("uses REQUEST_HASH_KEY when it is set", async () => {
    vi.stubEnv("REQUEST_HASH_KEY", "k".repeat(32));
    expect((await load())()).toBe("k".repeat(32));
  });

  it("without one, makes a random key once per process", async () => {
    vi.stubEnv("REQUEST_HASH_KEY", "");
    const key = await load();
    expect(key()).toMatch(/^[0-9a-f]{64}$/);
    expect(key()).toBe(key());
    vi.resetModules();
    expect((await load())()).not.toBe(key());
  });

  it("refuses a key shorter than 32 characters", async () => {
    vi.stubEnv("REQUEST_HASH_KEY", "short");
    expect(await load()).toThrow();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import paid from "../../fixtures/api/paid.json";
import { PAYMENT_HEADER } from "@/features/paywall";
import { challenge, json, ORIGIN, tick, TXID, URL_ } from "./helpers/mcp";

describe("mcpCli", () => {
  afterEach(() => vi.unstubAllEnvs());
  const AGENT = { ZECD_AGENT_RPC_USER: "agent-user", ZECD_AGENT_RPC_PASSWORD: "hunter2" };

  /** A fresh module per run, because the environment is read once per process. */
  async function cli(vars: Record<string, string>, args: string[], lines: object[] = [], fetchImpl?: typeof fetch) {
    vi.resetModules();
    const clean = { CHAIN_SOURCE: "fixture", ZCASH_NETWORK: "test", ZECD_AGENT_RPC_USER: "", ZECD_AGENT_RPC_PASSWORD: "" };
    for (const [name, value] of Object.entries({ ...clean, ...vars })) vi.stubEnv(name, value);
    const { mcpCli } = await import("@/features/agent");
    const out: string[] = [];
    const log: string[] = [];
    async function* input() {
      yield Buffer.from(lines.map((line) => `${JSON.stringify(line)}\n`).join(""));
      await tick(50);
    }
    const globalFetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected request"));
    const code = await mcpCli(args, { input: input(), write: (l) => out.push(l), log: (l) => log.push(l), fetch: fetchImpl });
    const strayRequests = globalFetch.mock.calls.length;
    globalFetch.mockRestore();
    return { code, out, log: log.join("\n"), strayRequests };
  }

  it.each([
    ["live mode without an allowed origin", { CHAIN_SOURCE: "zecd", ...AGENT }, [], /--allow-origin is missing/],
    ["live mode without the agent's wallet", { CHAIN_SOURCE: "zecd" }, ["--allow-origin", ORIGIN], /needs ZECD_AGENT_RPC_USER/],
    ["mainnet without the flag", { ZCASH_NETWORK: "main" }, [], /Pass --mainnet/],
    ["live mainnet without the flag", { CHAIN_SOURCE: "zecd", ZCASH_NETWORK: "main", ...AGENT }, ["--allow-origin", ORIGIN], /Pass --mainnet/],
    ["plain http", {}, ["--allow-origin", "http://api.test"], /must use https/],
    ["a lookalike of localhost", {}, ["--allow-origin", "http://localhost.evil.test"], /must use https/],
    ["an origin with a path", {}, ["--allow-origin", `${ORIGIN}/api`], /bare origin/],
    ["a wildcard", {}, ["--allow-origin", "*"], /bare origin/],
    ["a fractional limit", {}, ["--max-zat", "1.5"], /--max-zat must be a whole number/],
    ["a negative budget", {}, ["--session-zat=-1"], /--session-zat must be a whole number/],
    ["an unknown flag", {}, ["--nope"], /--nope/],
    ["a bad setting, without quoting it", { ZECD_AGENT_RPC_URL: "hunter2" }, [], /^error: check these settings: ZECD_AGENT_RPC_URL$/],
  ])("does not start with %s", async (_name, vars: Record<string, string>, args, message) => {
    const t = await cli(vars, args);
    expect(t.code).toBe(1);
    expect(t.log).toMatch(message);
    expect(t.log).not.toContain("hunter2");
    expect(t.out).toEqual([]);
  });

  it.each([
    ["live testnet", { CHAIN_SOURCE: "zecd", ...AGENT }, ["--allow-origin", `${ORIGIN}/`], "network test"],
    ["mainnet with the flag", { CHAIN_SOURCE: "zecd", ZCASH_NETWORK: "main", ...AGENT }, ["--allow-origin", ORIGIN, "--mainnet"], "network main"],
  ])("starts on %s and prints no secret", async (_name, vars, args, message) => {
    const t = await cli(vars, args);
    expect(t.code).toBe(0);
    expect(t.log).toContain(message);
    expect(t.log).not.toMatch(/hunter2|agent-user|127\.0\.0\.1/);
  });

  it("labels every fixture result as simulated, calls no wallet and shows nothing like a txid", async () => {
    const api = (async (_url: RequestInfo | URL, init?: RequestInit) =>
      new Headers(init?.headers).has(PAYMENT_HEADER) ? json({ ...paid, output: `txid ${TXID}` }) : json(challenge(), 402)) as typeof fetch;
    const call = (id: number, args: object) =>
      ({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "pay_and_fetch", arguments: args, _meta: { progressToken: id } } });
    const url = "http://localhost:3000/api/summarize";
    const t = await cli(AGENT, [], [
      { jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion: "2025-11-25" } },
      call(1, { url, body: { text: "a" } }),
      call(2, { url, body: { text: "b" }, max_zat: 5 }),
      call(3, { url: URL_, body: {} }),
    ], api);
    const messages = t.out.slice(1).map((line) => JSON.parse(line));
    const steps = messages.filter((m) => m.method).map((m) => m.params.message);
    expect(steps).toHaveLength(2);
    for (const step of steps) expect(step).toMatch(/^simulated, no payment was made: /);
    const results = messages.filter((m) => m.result).map((m) => m.result.content[0].text);
    expect(results).toHaveLength(3);
    for (const text of results) expect(JSON.parse(text).mode).toBe("simulated, no payment was made");
    const ok = results.map((text) => JSON.parse(text)).find((r) => !r.error);
    expect(ok).toMatchObject({ payment: "simulated, no payment was made", txid: null, api_output: "txid (id removed)" });
    for (const line of t.log.split("\n")) expect(line).toMatch(/^simulated, no payment was made: /);
    expect(t.out.join() + t.log).not.toMatch(/[0-9a-f]{64}/i);
    expect(t.strayRequests).toBe(0);
  });
});

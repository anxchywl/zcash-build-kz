import { describe, expect, it } from "vitest";
import calls from "../../fixtures/api/calls-public.json";
import fixture from "../../fixtures/api/challenge.json";
import evidence from "../../../docs/evidence.json";
import { judgeCli } from "@/features/audit";

const SITE = "https://site.test";
const served = calls.calls.find((call) => call.servedAt !== null)!;
const health = { ok: true, chain: { network: "test", source: "zecd", tipHeight: 5, ready: true } };
const prices = {
  x402Version: 1, scheme: "zcash-shielded", network: "zcash-testnet", feeHintZat: 10_000,
  paid: [{ method: "POST", path: "/api/summarize", description: "One summary", priceZat: 100_000, minConfirmations: 0, body: {} }],
};
const challenge = (over: object = {}, extra: object = {}) => {
  const base = fixture.accepts[0];
  return { ...fixture, accepts: [{ ...base, ...over, extra: { ...base.extra, source: "zecd", ...extra } }] };
};

type Reply = { status?: number; body: unknown };
/** A live site and an explorer that agree with docs/evidence.json, except where `over` says otherwise. */
async function run(over: Record<string, Reply | "down"> = {}) {
  const lines: string[] = [];
  const asked: string[] = [];
  const normal = (url: URL): Reply => {
    const { pathname } = url;
    if (pathname === "/api/health") return { body: health };
    if (pathname === "/.well-known/zatoll.json") return { body: prices };
    if (pathname === "/api/summarize") return { status: 402, body: challenge() };
    const id = pathname.split("/").pop()!;
    if (pathname.startsWith("/api/calls/")) return { body: { ...served, id, payment: { ...served.payment, paidZat: 100_000 } } };
    if (pathname.startsWith("/calls/")) return { body: "<html>" };
    const entry = evidence.entries.find(({ txid }) => txid === id)!;
    const data = {
      txid: id, blockHeight: String(entry.height), confirmations: 5, isCanonical: true, status: "confirmed", isCoinbase: false, hasSprout: false,
      inputCount: 0, outputCount: 0, orchardActions: 2, ironwoodActions: 0, saplingSpendCount: 0, saplingOutputCount: 0,
    };
    return { body: { data, meta: { network: entry.network === "main" ? "mainnet" : "testnet" } } };
  };
  const fakeFetch = (async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    asked.push(`${init?.method ?? "GET"} ${url.origin}${url.pathname}`);
    const special = Object.entries(over).find(([part]) => url.pathname.includes(part))?.[1];
    if (special === "down") throw new Error("connect ECONNREFUSED");
    const { status = 200, body } = special ?? normal(url);
    return Response.json(body, { status });
  }) as typeof fetch;
  const code = await judgeCli(["--url", SITE], { out: (line) => void lines.push(line), fetch: fakeFetch });
  return { code, text: lines.join("\n"), failed: lines.filter((line) => line.includes("FAIL")), asked };
}

const TOTAL = 2 + evidence.entries.length + evidence.entries.filter((e) => e.kind === "call" && e.network === "test").length;

describe("verify:judge", () => {
  it("numbers every check, passes and asks for one price without paying", async () => {
    const { code, text, failed, asked } = await run();
    expect(failed).toEqual([]);
    expect(code).toBe(0);
    expect(text).toContain(" 1. PASS  the live site answers");
    expect(text).toContain(`${TOTAL} of ${TOTAL} checks passed`);
    expect(asked.filter((line) => line.startsWith("POST"))).toEqual([`POST ${SITE}/api/summarize`]);
  });

  const [{ txid, callId }] = evidence.entries;
  it.each<[string, Record<string, Reply | "down">, string]>([
    ["the site is down", { "/api/health": "down" }, "the site did not answer"],
    ["the site shows fixture data", { "/api/health": { body: { ...health, chain: { ...health.chain, source: "fixture" } } } }, "fixture data, not the chain"],
    ["the route is free", { "/api/summarize": { body: {} } }, "the answer is 200, not 402"],
    ["the route is busy", { "/api/summarize": { status: 429, body: {} } }, "wait a minute"],
    ["the price is not the listed one", { "/api/summarize": { status: 402, body: challenge({ maxAmountRequired: "5" }) } }, "the price differs"],
    ["the memo names another call", { "/api/summarize": { status: 402, body: challenge({}, { callId: "fx0000000009" }) } }, "the memo does not name the call"],
    ["the link is malformed", { "/api/summarize": { status: 402, body: challenge({}, { uri: "zcash:nope" }) } }, "address rejected"],
    ["a transaction is unknown", { [txid]: { status: 404, body: { status: 404, detail: "Transaction not found" } } }, "no such transaction"],
    ["the explorer is down", { [txid]: "down" }, "the explorer is not reachable"],
    ["a receipt is not served", { [`/api/calls/${callId}`]: { body: { ...served, id: callId, servedAt: null } } }, "the call is not served"],
    ["a receipt page is gone", { [`/calls/${callId}`]: { status: 404, body: {} } }, "the page answered 404"],
  ])("fails one check and exits with 1 when %s", async (_name, over, reason) => {
    const { code, text, failed } = await run(over);
    expect(code).toBe(1);
    expect(failed).toHaveLength(1);
    expect(failed[0]).toContain(reason);
    expect(text).toContain(`${TOTAL - 1} of ${TOTAL} checks passed`);
  });
});

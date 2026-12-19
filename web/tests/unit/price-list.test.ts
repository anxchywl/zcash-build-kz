import { describe, expect, it, vi } from "vitest";
import { createListTool } from "@/features/agent/list-tool";
import { priceList, PriceListSchema, SummarizeRequestSchema, withPaywall } from "@/features/paywall";

const route = withPaywall(async () => ({ output: "x", model: "m", costCents: 0 }), {
  route: "summarize", priceZat: 300_000, schema: SummarizeRequestSchema, description: "One summary", minConfirmations: 2,
});
const list = priceList([route]);

describe("priceList", () => {
  it("lists what the route itself asks for", () => {
    expect(list).toMatchObject({ x402Version: 1, scheme: "zcash-shielded", network: "zcash-testnet", feeHintZat: 10_000 });
    expect(list.paid).toMatchObject([{ method: "POST", path: "/api/summarize", priceZat: 300_000, minConfirmations: 2 }]);
    expect(list.paid[0].body).toMatchObject({ type: "object", required: ["text"], properties: { text: { type: "string", maxLength: 8000 } } });
  });

  it("refuses a path that names another server", () => {
    for (const path of ["//evil.test/pay", "https://evil.test", "/a?b=c", "/@evil.test"]) {
      expect(PriceListSchema.safeParse({ ...list, paid: [{ ...list.paid[0], path }] }).success).toBe(false);
    }
  });
});

describe("list_paid_endpoints", () => {
  const ctx = { signal: new AbortController().signal, progress: () => {} };
  async function run(answer: (url: string) => Response | Promise<Response>, origins = ["https://api.test"], args: unknown = {}) {
    const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(init).toMatchObject({ redirect: "manual" });
      expect(init?.method).toBeUndefined();
      return answer(String(url));
    });
    const tool = createListTool({ origins, maxZat: 200_000, network: "test", fetch: fetchImpl as typeof fetch, timeoutMs: 50 });
    const { content, isError } = await tool.call(args, ctx);
    return { isError, data: JSON.parse(content[0].text), urls: fetchImpl.mock.calls.map(([url]) => String(url)) };
  }

  it("gives full urls, prices and the operator's limit", async () => {
    const { isError, data, urls } = await run(() => Response.json(list));
    expect(isError).toBe(false);
    expect(urls).toEqual(["https://api.test/.well-known/zatoll.json"]);
    expect(data.limit_per_call_zat).toBe(200_000);
    expect(data.apis[0].paid[0]).toMatchObject({ url: "https://api.test/api/summarize", price_zat: 300_000, expected_fee_zat: 10_000, min_confirmations: 2 });
  });

  it("reports one bad API next to a good one", async () => {
    const { isError, data } = await run((url) => (url.includes("down") ? Promise.reject(new Error("secret host")) : Response.json(list)), ["https://down.test", "https://api.test"]);
    expect(isError).toBe(false);
    expect(data.apis[0]).toEqual({ origin: "https://down.test", error: "the API could not be reached or did not answer in time" });
    expect(data.apis[1].paid).toHaveLength(1);
  });

  it.each([
    ["a redirect", () => new Response(null, { status: 302, headers: { location: "https://evil.test" } }), /answered 302/],
    ["no list", () => new Response("no", { status: 404 }), /answered 404/],
    ["a web page", () => new Response("<html>"), /not JSON/],
    ["another format", () => Response.json({ paid: [] }), /unknown format/],
    ["another network", () => Response.json({ ...list, network: "zcash-mainnet" }), /zcash-mainnet/],
    ["a huge list", () => Response.json({ ...list, more: "x".repeat(30_000) }), /too long/],
  ])("says what is wrong with %s", async (_name, answer, message) => {
    const { isError, data } = await run(answer);
    expect(isError).toBe(true);
    expect(data.apis[0].error).toMatch(message);
  });

  it("takes no arguments, so a model cannot point it elsewhere", async () => {
    const { isError, urls } = await run(() => Response.json(list), ["https://api.test"], { origin: "https://evil.test" });
    expect(isError).toBe(true);
    expect(urls).toEqual([]);
  });
});

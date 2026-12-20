import { describe, expect, it } from "vitest";
import { tokenizeLine, type CodeLang } from "@/components/ui/code-tokens";
import { curlExample, mcpConfig } from "@/features/agents/content";
import { EXCHANGE_CODE, ROUTE_CODE } from "@/features/landing/content";

const kinds = (line: string, lang: CodeLang) =>
  tokenizeLine(line, lang).flatMap(({ text, kind }) => (kind ? [[kind, text]] : []));

describe("tokenizeLine", () => {
  it("colors TypeScript", () => {
    expect(kinds('import { z } from "zod"; // schema', "ts")).toEqual([
      ["keyword", "import"], ["keyword", "from"], ["string", '"zod"'], ["comment", "// schema"],
    ]);
    expect(kinds("    priceZat: 100_000,", "ts")).toEqual([["number", "100_000"]]);
  });

  it("tells JSON keys from strings, and leaves numbers inside strings alone", () => {
    expect(kinds('"x402Version": 1, "maxAmountRequired": "100000"', "json")).toEqual([
      ["key", '"x402Version"'], ["number", "1"], ["key", '"maxAmountRequired"'], ["string", '"100000"'],
    ]);
  });

  it("colors a shell command and keeps a # inside quotes", () => {
    expect(kinds("# 1. ask", "bash")).toEqual([["comment", "# 1. ask"]]);
    expect(kinds(`curl -X POST -d '{"a":"# b"}' --max 2`, "bash")).toEqual([
      ["keyword", "curl"], ["key", "-X"], ["key", "-d"], ["string", `'{"a":"# b"}'`], ["key", "--max"],
    ]);
  });

  it("colors the HTTP exchange", () => {
    expect(kinds("HTTP/2 402", "http")).toEqual([["keyword", "HTTP/2 402"]]);
    expect(kinds("X-PAYMENT: this JSON in base64url", "http")).toEqual([["keyword", "X-PAYMENT"]]);
  });

  it("never changes the code it colors", () => {
    const origin = "https://z402.anxchywl.dev";
    const list = { x402Version: 1, scheme: "zcash-shielded", network: "zcash-testnet", paid: [] } as unknown as Parameters<typeof curlExample>[1];
    const blocks: [string, CodeLang][] = [
      [ROUTE_CODE, "ts"], [mcpConfig(origin), "json"], [curlExample(origin, list), "bash"], [EXCHANGE_CODE, "http"],
    ];
    for (const [code, lang] of blocks) {
      for (const line of code.split("\n")) expect(tokenizeLine(line, lang).map((t) => t.text).join("")).toBe(line);
    }
  });
});

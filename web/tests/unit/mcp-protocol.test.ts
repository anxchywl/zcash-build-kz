import { describe, expect, it } from "vitest";
import { serveMcp } from "@/features/agent/mcp";
import { setup, tick, TXID, URL_ } from "./helpers/mcp";

describe("serveMcp", () => {
  const META = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
  const rpc = (id: unknown, method: string, params?: object) => ({ jsonrpc: "2.0", id, method, params });
  const hello = (protocolVersion = "2025-11-25") => rpc(0, "initialize", { protocolVersion, capabilities: {}, clientInfo: { name: "t", version: "1" } });
  const pay = (id: unknown, text = "hello", more: object = {}) =>
    rpc(id, "tools/call", { name: "pay_and_fetch", arguments: { url: URL_, body: { text } }, ...more });

  function serve(t = setup()) {
    const out: Array<Record<string, never>> = [];
    const queue: Array<Uint8Array | null> = [];
    let wake = () => {};
    async function* input() {
      for (;;) {
        const chunk = queue.shift();
        if (chunk === null) return;
        if (chunk) yield chunk;
        else await new Promise<void>((resolve) => (wake = resolve));
      }
    }
    const push = (chunk: Uint8Array | null) => (queue.push(chunk), wake());
    const done = serveMcp([t.tool], {
      input: input(),
      write: (line) => {
        expect(line).not.toContain("\n");
        out.push(JSON.parse(line));
      },
    });
    const raw = (text: string) => push(Buffer.from(text));
    return { ...t, out, raw, push, send: (...m: object[]) => raw(m.map((x) => `${JSON.stringify(x)}\n`).join("")), end: () => (push(null), done) };
  }

  it("negotiates the version with initialize and then serves the tool", async () => {
    const s = serve();
    s.send(hello("2025-06-18"), { jsonrpc: "2.0", method: "notifications/initialized" }, rpc("a", "tools/list"), rpc("p", "ping"), pay(1));
    await tick(30);
    await s.end();
    expect(s.out.map((m) => m.id)).toEqual([0, "a", "p", 1]);
    expect(s.out[0].result).toMatchObject({ protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "zatoll" } });
    const [tool] = (s.out[1].result as { tools: Array<{ name: string; inputSchema: object }> }).tools;
    expect(tool.name).toBe("pay_and_fetch");
    expect(tool.inputSchema).toMatchObject({ type: "object", required: ["url", "body"], additionalProperties: false });
    expect(s.out[2].result).toEqual({});
    expect(s.out[3].result).toMatchObject({ isError: false, content: [{ type: "text" }] });
  });

  it.each(["2099-01-01", "2026-07-28", "2025-03-26"])("offers its latest handshake version for %s", async (version) => {
    const s = serve();
    s.send(hello(version));
    await s.end();
    expect(s.out[0].result).toMatchObject({ protocolVersion: "2025-11-25" });
  });

  it("serves the stateless revision without a handshake", async () => {
    const s = serve();
    s.send(
      rpc(1, "server/discover", { _meta: META }),
      pay(2, "hello", { _meta: { ...META, progressToken: "tok" } }),
      rpc(3, "tools/list", { _meta: { ...META, "io.modelcontextprotocol/protocolVersion": "1900-01-01" } }),
      rpc(4, "tools/list", { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } }),
      rpc(5, "tools/list"),
    );
    await tick(30);
    await s.end();
    const byId = (id: number) => s.out.find((m) => m.id === id);
    expect(byId(1)?.result).toMatchObject({ resultType: "complete", supportedVersions: expect.arrayContaining(["2026-07-28", "2025-11-25"]), cacheScope: "public" });
    expect(byId(2)?.result).toMatchObject({ resultType: "complete", isError: false });
    expect(byId(3)?.error).toMatchObject({ code: -32022, data: { requested: "1900-01-01" } });
    expect([byId(4)?.error, byId(5)?.error]).toMatchObject([{ code: -32602 }, { code: -32602 }]);
    const progress = s.out.filter((m) => m.method === "notifications/progress").map((m) => m.params);
    expect(progress).toMatchObject([{ progressToken: "tok", progress: 1 }, { progressToken: "tok", progress: 2 }]);
  });

  it("answers bad messages with protocol errors and keeps serving", async () => {
    const s = serve();
    s.send(hello());
    s.raw('{"jsonrpc":\n\n\r\nnull\n"text"\n');
    s.send([rpc(1, "ping"), pay(2)], { id: 3, method: "ping" }, rpc(null, "ping"), rpc(1.5, "ping"), rpc(4, "nope"), rpc(5, "tools/call"));
    s.send(rpc(6, "tools/call", { name: "other" }), rpc(7, "initialize"), rpc(8, "tools/call", { name: "pay_and_fetch" }));
    s.send({ jsonrpc: "2.0", id: 9, result: {} }, { jsonrpc: "2.0", method: "nope", params: 5 }, { jsonrpc: "2.0", method: "notifications/cancelled" });
    s.raw(`{"jsonrpc":"2.0","id":10,"method":"ping","params":{"x":"${"x".repeat(3_000_000)}"}}\n`);
    s.send(rpc(11, "ping"));
    await tick(20);
    await s.end();
    const codes = s.out.filter((m) => m.error).map((m) => [m.id, (m.error as { code: number }).code]);
    expect(codes).toEqual([
      [undefined, -32700], [undefined, -32600], [undefined, -32600], [undefined, -32600], [3, -32600], [undefined, -32600],
      [undefined, -32600], [4, -32601], [5, -32602], [6, -32602], [7, -32602], [undefined, -32600],
    ]);
    expect(s.out.find((m) => m.id === 8)?.result).toMatchObject({ isError: true });
    expect(s.out.find((m) => m.id === 11)?.result).toEqual({});
    expect(s.wallet.send).not.toHaveBeenCalled();
  });

  it("reads a message cut inside a character, and drops an unfinished last line", async () => {
    const s = serve();
    const bytes = Buffer.from(`${JSON.stringify(hello())}\n${JSON.stringify(pay(1, "қазақ"))}\n${JSON.stringify(pay(2))}`);
    for (const byte of bytes) s.push(Uint8Array.of(byte));
    await tick(50);
    await s.end();
    expect(JSON.parse(s.seen[0].body)).toEqual({ text: "қазақ" });
    expect(s.wallet.send).toHaveBeenCalledOnce();
  });

  it("does not pay for a tools/call without an id, or twice for a reused id", async () => {
    const s = serve();
    s.send(hello(), pay(undefined), pay(1, "a"), pay(1, "b"));
    await tick(30);
    await s.end();
    expect(s.wallet.send).toHaveBeenCalledOnce();
    expect(s.out[1]).toMatchObject({ id: 1, error: { code: -32600 } });
  });

  it("sends nothing more for a cancelled request, and the same request later does not pay again", async () => {
    const t = setup();
    t.wallet.send.mockImplementation(async () => (await tick(20), { txid: TXID }));
    const s = serve(t);
    s.send(hello(), pay(1, "hello", { _meta: { progressToken: 5 } }));
    await tick(10);
    s.send({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 1 } });
    await tick(40);
    expect(s.out.filter((m) => m.id === 1)).toEqual([]);
    s.send(pay(2));
    await tick(20);
    await s.end();
    expect(JSON.stringify(s.out.find((m) => m.id === 2))).toContain("no new payment");
    expect(s.wallet.send).toHaveBeenCalledOnce();
  });

  it("when the input closes, starts no new payment and waits for the one in progress", async () => {
    const t = setup();
    t.wallet.waitForNotes.mockImplementationOnce(async () => {}).mockImplementation(() => new Promise(() => {}));
    t.wallet.send.mockImplementation(async () => (await tick(40), { txid: TXID }));
    const s = serve(t);
    s.send(hello(), pay(1, "a"), pay(2, "b"));
    await tick(10);
    await s.end();
    expect(s.wallet.send).toHaveBeenCalledOnce();
    expect(s.log.filter((line) => line.endsWith(`txid ${TXID}`))).toHaveLength(1);
    expect(s.log.filter((line) => line.endsWith("nothing was paid"))).toHaveLength(1);
  });
});

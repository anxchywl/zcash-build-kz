// Hand-written MCP server for a fixed set of tools: JSON-RPC 2.0, one message per line, over stdio.
// It serves the current stateless revision and the older ones that open with "initialize".
import { z } from "zod";
import type { ToolContext, ToolResult } from "./pay-tool";

const CURRENT = "2026-07-28";
const WITH_HANDSHAKE = ["2025-11-25", "2025-06-18", "2024-11-05"];
const SUPPORTED = [CURRENT, ...WITH_HANDSHAKE];
const SERVER = { name: "zatoll", title: "Zatoll", version: "0.1.0" };
const CAPABILITIES = { tools: {} };
const CACHE = { ttlMs: 3_600_000, cacheScope: "public" };
const MAX_LINE_CHARS = 1024 * 1024;

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;
const UNSUPPORTED_VERSION = -32022;

const VERSION_KEY = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities";
const SERVER_KEY = "io.modelcontextprotocol/serverInfo";

const IdSchema = z.union([z.string(), z.number().int()]);
const FieldsSchema = z.record(z.string(), z.unknown());
const MessageSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: IdSchema,
  method: z.string(),
  params: FieldsSchema.default({}),
});
const MetaSchema = z.object({
  progressToken: IdSchema.optional(),
  [VERSION_KEY]: z.string().optional(),
  [CAPABILITIES_KEY]: FieldsSchema.optional(),
});
const CallSchema = z.object({ name: z.string(), arguments: z.unknown().default({}) });

type Id = z.infer<typeof IdSchema>;
type Message = z.infer<typeof MessageSchema>;

class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly data?: unknown,
  ) {
    super(message);
  }
}

export type McpTool = {
  definition: { name: string };
  call: (args: unknown, ctx: ToolContext) => Promise<ToolResult>;
};

export type McpIo = {
  input: AsyncIterable<Uint8Array>;
  /** Writes one protocol message. Nothing else may reach stdout. */
  write: (line: string) => void;
};

/** Cuts the input into lines. An oversized line comes out as null, and an unfinished last line is dropped. */
async function* readLines(input: AsyncIterable<Uint8Array>): AsyncGenerator<string | null> {
  const decoder = new TextDecoder();
  let rest = "";
  let skipping = false;
  for await (const chunk of input) {
    const parts = decoder.decode(chunk, { stream: true }).split("\n");
    for (const [i, part] of parts.entries()) {
      if (!skipping) rest += part;
      if (rest.length > MAX_LINE_CHARS) {
        rest = "";
        skipping = true;
      }
      if (i === parts.length - 1) break;
      yield skipping ? null : rest;
      rest = "";
      skipping = false;
    }
  }
}

/**
 * Serves until the input ends. Then every running call is cancelled: one that has not paid never
 * will, and one that is paying is waited for, so that its outcome reaches the operator's log.
 */
export async function serveMcp(tools: McpTool[], { input, write }: McpIo): Promise<void> {
  const calls = new Map<Id, AbortController>();
  const running = new Set<Promise<void>>();
  let initialized = false;

  const send = (message: object) => write(JSON.stringify({ jsonrpc: "2.0", ...message }));
  const fail = (id: Id | undefined, { code, message, data }: RpcError) => send({ id, error: { code, message, data } });

  /** Runs the tool without holding up the messages that follow, such as its own cancellation. */
  function startCall(id: Id, params: Message["params"], progressToken: Id | undefined, reply: (result: object) => void) {
    const parsed = CallSchema.safeParse(params);
    if (!parsed.success) throw new RpcError(INVALID_PARAMS, "tools/call needs a tool name");
    const tool = tools.find(({ definition }) => definition.name === parsed.data.name);
    if (!tool) throw new RpcError(INVALID_PARAMS, "Unknown tool");
    if (calls.has(id)) throw new RpcError(INVALID_REQUEST, "This id is already in use by a running request");
    const controller = new AbortController();
    const { signal } = controller;
    let step = 0;
    const progress = (message: string) => {
      if (progressToken === undefined || signal.aborted) return;
      send({ method: "notifications/progress", params: { progressToken, progress: ++step, message } });
    };
    calls.set(id, controller);
    const run: Promise<void> = tool
      .call(parsed.data.arguments, { signal, progress })
      .then(
        (result) => {
          if (!signal.aborted) reply(result);
        },
        () => {
          if (!signal.aborted) fail(id, new RpcError(INTERNAL_ERROR, "Internal error"));
        },
      )
      .finally(() => {
        calls.delete(id);
        running.delete(run);
      });
    running.add(run);
  }

  function handle({ id, method, params }: Message) {
    if (method === "ping") return send({ id, result: {} });
    if (method === "initialize") {
      const asked = params.protocolVersion;
      if (typeof asked !== "string") throw new RpcError(INVALID_PARAMS, "initialize needs a protocolVersion");
      initialized = true;
      const protocolVersion = WITH_HANDSHAKE.includes(asked) ? asked : WITH_HANDSHAKE[0];
      return send({ id, result: { protocolVersion, capabilities: CAPABILITIES, serverInfo: SERVER } });
    }

    const meta = MetaSchema.safeParse(params._meta ?? {});
    if (!meta.success) throw new RpcError(INVALID_PARAMS, "Invalid _meta");
    const version = meta.data[VERSION_KEY];
    if (version === undefined && !initialized) {
      throw new RpcError(INVALID_PARAMS, "Send initialize first, or name the protocol version in _meta");
    }
    if (version !== undefined && version !== CURRENT) {
      throw new RpcError(UNSUPPORTED_VERSION, "Unsupported protocol version", { supported: SUPPORTED, requested: version });
    }
    if (version !== undefined && !meta.data[CAPABILITIES_KEY]) {
      throw new RpcError(INVALID_PARAMS, "_meta needs the client capabilities");
    }
    const reply = (result: object, cache: object = {}) =>
      version === undefined
        ? send({ id, result })
        : send({ id, result: { resultType: "complete", ...result, ...cache, _meta: { [SERVER_KEY]: SERVER } } });
    if (method === "server/discover") return reply({ supportedVersions: SUPPORTED, capabilities: CAPABILITIES }, CACHE);
    if (method === "tools/list") return reply({ tools: tools.map(({ definition }) => definition) }, CACHE);
    if (method === "tools/call") return startCall(id, params, meta.data.progressToken, reply);
    throw new RpcError(METHOD_NOT_FOUND, "Method not found");
  }

  function receive(line: string | null) {
    if (line === null) return fail(undefined, new RpcError(INVALID_REQUEST, "The message is too long"));
    if (line.trim() === "") return;
    let raw: unknown;
    try {
      raw = JSON.parse(line);
    } catch {
      return fail(undefined, new RpcError(PARSE_ERROR, "The line is not valid JSON"));
    }
    if (Array.isArray(raw)) return fail(undefined, new RpcError(INVALID_REQUEST, "Batches are not supported"));
    const fields = FieldsSchema.safeParse(raw).data ?? {};
    // responses and notifications never get an answer, not even when they are malformed
    if (typeof fields.method === "string" ? !("id" in fields) : "result" in fields || "error" in fields) {
      const target = IdSchema.safeParse(FieldsSchema.safeParse(fields.params).data?.requestId).data;
      if (fields.method === "notifications/cancelled" && target !== undefined) calls.get(target)?.abort();
      return;
    }
    const message = MessageSchema.safeParse(raw);
    if (!message.success) {
      return fail(IdSchema.safeParse(fields.id).data, new RpcError(INVALID_REQUEST, "Not a JSON-RPC 2.0 request"));
    }
    try {
      handle(message.data);
    } catch (err) {
      fail(message.data.id, err instanceof RpcError ? err : new RpcError(INTERNAL_ERROR, "Internal error"));
    }
  }

  try {
    for await (const line of readLines(input)) receive(line);
  } catch {
    // a broken input ends the session like a closed one
  }
  for (const controller of calls.values()) controller.abort();
  await Promise.all(running);
}

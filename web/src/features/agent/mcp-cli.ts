// Starts the MCP server for scripts/mcp.ts. The limits are the operator's flags, so the model cannot change them.
import { parseArgs } from "node:util";
import { z } from "zod";
import { env, zecdAgentConfig } from "@/lib/env";
import { createListTool } from "./list-tool";
import { serveMcp, type McpIo } from "./mcp";
import { SIMULATED } from "./pay-schema";
import { createPayTool } from "./pay-tool";
import { zecdSpendClient } from "./spend";

export type McpCliIo = McpIo & { log: (line: string) => void; fetch?: typeof fetch };

const USAGE =
  "usage: npm run -s mcp -- --allow-origin https://api.example [--allow-origin ...] [--max-zat 200000] [--session-zat 1000000] [--mainnet]";
const FIXTURE_ORIGIN = "http://localhost:3000";
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

function readOrigin(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || (value !== url.origin && value !== `${url.origin}/`)) {
    throw new Error(`--allow-origin must be a bare origin such as https://api.example. ${USAGE}`);
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOCAL_HOSTS.includes(url.hostname))) {
    throw new Error("--allow-origin must use https, only localhost may use http");
  }
  return url.origin;
}

function readZat(flag: string, value: string): number {
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`${flag} must be a whole number of zatoshi. ${USAGE}`);
  }
  return Number(value);
}

function readArgs(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      "allow-origin": { type: "string", multiple: true, default: [] },
      "max-zat": { type: "string", default: "200000" },
      "session-zat": { type: "string", default: "1000000" },
      mainnet: { type: "boolean", default: false },
    },
  });
  return {
    origins: values["allow-origin"].map(readOrigin),
    maxZat: readZat("--max-zat", values["max-zat"]),
    sessionZat: readZat("--session-zat", values["session-zat"]),
    mainnet: values.mainnet,
  };
}

async function start(args: string[], { log, fetch, ...io }: McpCliIo): Promise<void> {
  const { origins, maxZat, sessionZat, mainnet } = readArgs(args);
  const { CHAIN_SOURCE, ZCASH_NETWORK: network } = env();
  const live = CHAIN_SOURCE === "zecd";
  if (network === "main" && !mainnet) {
    throw new Error("ZCASH_NETWORK is main. Pass --mainnet to let a model spend real money");
  }
  if (live && origins.length === 0) throw new Error(`--allow-origin is missing. ${USAGE}`);
  if (origins.length === 0) origins.push(FIXTURE_ORIGIN);
  // the only place that picks a wallet: fixture mode never gets one that can spend
  const wallet = live ? zecdSpendClient(zecdAgentConfig()) : null;
  const print = (line: string) => log(live ? line : `${SIMULATED}: ${line}`);
  print(`network ${network}, ${origins.join(", ")}, up to ${maxZat} zat a call and ${sessionZat} zat in all`);
  const pay = createPayTool({ origins, maxZat, sessionZat, network, wallet, log: print, fetch });
  await serveMcp([createListTool({ origins, maxZat, network, fetch }), pay], io);
}

function describe(err: unknown): string {
  // names the variable and never quotes its value
  if (err instanceof z.ZodError) return `check these settings: ${err.issues.map((i) => i.path.join(".")).join(", ")}`;
  return err instanceof Error ? err.message : String(err);
}

/** Runs the MCP server until the client closes the input, and returns the exit code. */
export async function mcpCli(args: string[], io: McpCliIo): Promise<number> {
  try {
    await start(args, io);
    return 0;
  } catch (err) {
    io.log(`error: ${describe(err)}`);
    return 1;
  }
}

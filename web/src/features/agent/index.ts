// Public surface of the agent SDK and its MCP server, and the CLI that scripts/agent.ts starts.
// Server and CLI only: the spend client holds RPC credentials.
import { parseArgs } from "node:util";
import { PaidResponseSchema, type PaymentRequirements } from "@/features/paywall";
import { env, zecdAgentConfig } from "@/lib/env";
import { formatZec } from "@/lib/zcash";
import { PaidCallError, payingFetch, readChallenge, type PayingEvent } from "./paying-fetch";
import { CALL_FEE_ZAT, MAX_SPLIT, MIN_SPLIT, zecdSpendClient } from "./spend";
import type { NoteCount, SpendClient } from "./wallet";

export { mcpCli } from "./mcp-cli";
export * from "./pay-tool";
export * from "./paying-fetch";
export * from "./spend";
export * from "./wallet";

const USAGE =
  'usage: npm run agent -- --text "..." [--url URL] [--max-zat 200000] [--dry-run], or npm run agent -- --split 12';
const SIMULATED = "simulated, no payment was made";
const SIMULATED_TIMEOUT_MS = 10_000;

type Print = (text: string) => void;
export type CliIo = { out: Print; err: Print; fetch: typeof fetch };

/** Prints line by line. In fixture mode every line carries the label and nothing looks like a txid. */
function printer(print: Print, simulated: boolean): Print {
  return (text) => {
    for (const line of text.split(/\r\n|[\n\r\u2028\u2029]/)) {
      // control characters in an API answer could overwrite the label in a terminal
      const clean = line.replace(/\p{Cc}/gu, " ");
      print(simulated ? `${SIMULATED}: ${clean.replace(/[0-9a-f]{64,}/gi, "(id removed)")}` : clean);
    }
  };
}

function readArgs(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      url: { type: "string", default: "http://localhost:3000/api/summarize" },
      text: { type: "string" },
      "max-zat": { type: "string", default: "200000" },
      split: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const maxZat = Number(values["max-zat"]);
  const split = values.split === undefined ? null : Number(values.split);
  if (split !== null) {
    if (values.text !== undefined || values["dry-run"]) throw new Error(`--split runs on its own. ${USAGE}`);
    if (!/^\d+$/.test(values.split ?? "") || split < MIN_SPLIT || split > MAX_SPLIT) {
      throw new Error(`--split must be a whole number from ${MIN_SPLIT} to ${MAX_SPLIT}. ${USAGE}`);
    }
  }
  if (split === null && !values.text?.trim()) throw new Error(`--text is missing. ${USAGE}`);
  if (!/^\d+$/.test(values["max-zat"]) || !Number.isSafeInteger(maxZat)) {
    throw new Error(`--max-zat must be a whole number of zatoshi. ${USAGE}`);
  }
  if (!URL.canParse(values.url)) throw new Error(`--url is not a URL. ${USAGE}`);
  return { url: values.url, text: values.text ?? "", maxZat, split, dryRun: values["dry-run"] };
}

function challengeLine({ payTo, maxAmountRequired, extra }: PaymentRequirements): string {
  const coin = extra.network === "test" ? "TAZ" : "ZEC";
  const price = formatZec(Number(maxAmountRequired));
  return `challenge: call ${extra.callId}, ${price} ${coin} plus ${formatZec(extra.feeHintZat)} fee to ${payTo}`;
}

function notesLine({ spendable, waiting }: NoteCount): string {
  const wait = spendable === 0 && waiting > 0 ? ", waiting for one (change takes about 2 minutes)" : "";
  return `notes: ${spendable} spendable, ${waiting} unconfirmed${wait}`;
}

async function failure(res: Response): Promise<Error> {
  return new Error(`the API answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

async function run(args: string[], simulated: boolean, out: Print, fetchImpl: typeof fetch): Promise<void> {
  const { url, text, maxZat, split, dryRun } = readArgs(args);
  const init = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) };

  if (dryRun) {
    const res = await fetchImpl(url, init);
    if (res.status !== 402) throw await failure(res);
    out(challengeLine(await readChallenge(res, maxZat, env().ZCASH_NETWORK)));
    out("dry run: stopped before paying");
    return;
  }

  // the only place that picks a wallet: fixture mode never gets one that can spend
  let spend: SpendClient = { send: async () => ({ txid: "simulated" }) };
  if (simulated) {
    if (split !== null) throw new Error("--split sends a real transaction and needs CHAIN_SOURCE=zecd");
  } else {
    const wallet = zecdSpendClient(zecdAgentConfig(), { onNotes: (count) => out(notesLine(count)) });
    const callZat = env().PRICE_ZAT + CALL_FEE_ZAT;
    if (split !== null) {
      const { txid, noteZat } = await wallet.split(split, callZat);
      out(`split: ${split} notes of ${formatZec(noteZat)} each, txid ${txid}`);
      out("the new notes are spendable after 3 or 4 confirmations, about 2 minutes");
      return;
    }
    await wallet.waitForNotes(callZat);
    spend = wallet;
  }

  let seen = "";
  let minConfirmations = 0;
  const onEvent = (event: PayingEvent) => {
    if (event.type === "challenge") {
      out(challengeLine(event.challenge));
      minConfirmations = event.challenge.extra.minConfirmations;
    }
    if (event.type === "paid") out(simulated ? "pay: skipped, no wallet was called" : `paid: txid ${event.txid}`);
    if (event.type === "seen") seen = `seen after ${Math.round(event.afterMs / 1000)} s`;
  };
  const timeoutMs = simulated ? SIMULATED_TIMEOUT_MS : undefined;
  const res = await payingFetch(url, init, { spend, maxZat, timeoutMs, fetch: fetchImpl, onEvent });
  if (!res.ok) throw await failure(res);
  const paid = PaidResponseSchema.parse(await res.json());
  if (simulated) {
    out("retry: the API answered 200 to the request that names the call");
    out(`output (${SIMULATED}): ${paid.output}`);
  } else {
    if (seen) out(minConfirmations > 0 ? `confirmed, the API asks for ${minConfirmations} ${minConfirmations === 1 ? "confirmation" : "confirmations"}` : seen);
    out(`output: ${paid.output}`);
  }
  out(`receipt: ${new URL(paid.receiptUrl, url).href}`);
}

function describe(err: unknown, simulated: boolean): string {
  if (simulated && err instanceof PaidCallError) {
    return "the API did not accept the simulated payment, so it is a live one. To pay it for real, set CHAIN_SOURCE=zecd";
  }
  const message = err instanceof Error ? err.message : String(err);
  return message === "fetch failed" ? "the API is not reachable, check --url" : message;
}

/** Runs the agent CLI and returns its exit code. CHAIN_SOURCE decides if the payment is real. */
export async function agentCli(args: string[], io: Partial<CliIo> = {}): Promise<number> {
  const { out = console.log, err = console.error, fetch: fetchImpl = fetch } = io;
  const simulated = env().CHAIN_SOURCE === "fixture";
  try {
    await run(args, simulated, printer(out, simulated), fetchImpl);
    return 0;
  } catch (error) {
    printer(err, simulated)(`error: ${describe(error, simulated)}`);
    return 1;
  }
}

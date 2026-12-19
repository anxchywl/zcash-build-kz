import { parseArgs } from "node:util";
import { payingFetch, readChallenge, zecdSpendClient, type PayingEvent } from "@/features/agent";
import { PaidResponseSchema, type PaymentChallenge } from "@/features/paywall";
import { env, zecdAgentConfig } from "@/lib/env";
import { formatZec } from "@/lib/zcash";

const USAGE = 'usage: npm run agent -- --text "..." [--url URL] [--max-zat 200000] [--dry-run]';

function readArgs() {
  const { values } = parseArgs({
    options: {
      url: { type: "string", default: "http://localhost:3000/api/summarize" },
      text: { type: "string" },
      "max-zat": { type: "string", default: "200000" },
      "dry-run": { type: "boolean", default: false },
    },
  });
  const maxZat = Number(values["max-zat"]);
  if (!values.text?.trim()) throw new Error(`--text is missing. ${USAGE}`);
  if (!/^\d+$/.test(values["max-zat"]) || !Number.isSafeInteger(maxZat)) {
    throw new Error(`--max-zat must be a whole number of zatoshi. ${USAGE}`);
  }
  if (!URL.canParse(values.url)) throw new Error(`--url is not a URL. ${USAGE}`);
  return { url: values.url, text: values.text, maxZat, dryRun: values["dry-run"] };
}

function printChallenge(c: PaymentChallenge): void {
  const coin = c.network === "test" ? "TAZ" : "ZEC";
  console.log(`challenge: call ${c.callId}, ${c.amountZat} zat (${formatZec(c.amountZat)} ${coin}) to ${c.address}`);
}

function printEvent(event: PayingEvent): void {
  if (event.type === "challenge") printChallenge(event.challenge);
  if (event.type === "paid") console.log(`paid: txid ${event.txid}`);
  if (event.type === "seen") console.log(`seen after ${Math.round(event.afterMs / 1000)} s`);
}

async function failure(res: Response): Promise<Error> {
  return new Error(`the API answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

async function main(): Promise<void> {
  const { url, text, maxZat, dryRun } = readArgs();
  const init = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  };

  if (dryRun) {
    const res = await fetch(url, init);
    if (res.status !== 402) throw await failure(res);
    printChallenge(await readChallenge(res, maxZat, env().ZCASH_NETWORK));
    console.log("dry run: stopped before paying");
    return;
  }

  const spend = zecdSpendClient(zecdAgentConfig());
  const res = await payingFetch(url, init, { spend, maxZat, onEvent: printEvent });
  if (!res.ok) throw await failure(res);
  const paid = PaidResponseSchema.parse(await res.json());
  console.log(`output: ${paid.output}`);
  console.log(`receipt: ${new URL(paid.receiptUrl, url).href}`);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`error: ${message === "fetch failed" ? "the API is not reachable, check --url" : message}`);
  process.exitCode = 1;
});

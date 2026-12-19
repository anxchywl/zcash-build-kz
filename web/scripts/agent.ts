import { parseArgs } from "node:util";
import {
  CALL_FEE_ZAT,
  MAX_SPLIT,
  MIN_SPLIT,
  payingFetch,
  readChallenge,
  zecdSpendClient,
  type NoteCount,
  type PayingEvent,
} from "@/features/agent";
import { PaidResponseSchema, type PaymentRequirements } from "@/features/paywall";
import { env, zecdAgentConfig } from "@/lib/env";
import { formatZec } from "@/lib/zcash";

const USAGE =
  'usage: npm run agent -- --text "..." [--url URL] [--max-zat 200000] [--dry-run], or npm run agent -- --split 12';

function readArgs() {
  const { values } = parseArgs({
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

function printChallenge({ payTo, maxAmountRequired, extra }: PaymentRequirements): void {
  const coin = extra.network === "test" ? "TAZ" : "ZEC";
  const price = formatZec(Number(maxAmountRequired));
  console.log(`challenge: call ${extra.callId}, ${price} ${coin} plus ${formatZec(extra.feeHintZat)} fee to ${payTo}`);
}

function printNotes({ spendable, waiting }: NoteCount): void {
  const wait = spendable === 0 && waiting > 0 ? ", waiting for one (change takes about 2 minutes)" : "";
  console.log(`notes: ${spendable} spendable, ${waiting} unconfirmed${wait}`);
}

async function failure(res: Response): Promise<Error> {
  return new Error(`the API answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

async function main(): Promise<void> {
  const { url, text, maxZat, split, dryRun } = readArgs();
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

  const wallet = zecdSpendClient(zecdAgentConfig(), { onNotes: printNotes });
  const callZat = env().PRICE_ZAT + CALL_FEE_ZAT;
  if (split !== null) {
    const { txid, noteZat } = await wallet.split(split, callZat);
    console.log(`split: ${split} notes of ${formatZec(noteZat)} each, txid ${txid}`);
    console.log("the new notes are spendable after 3 or 4 confirmations, about 2 minutes");
    return;
  }

  await wallet.waitForNotes(callZat);
  let seen = "";
  let minConfirmations = 0;
  const onEvent = (event: PayingEvent) => {
    if (event.type === "challenge") {
      printChallenge(event.challenge);
      minConfirmations = event.challenge.extra.minConfirmations;
    }
    if (event.type === "paid") console.log(`paid: txid ${event.txid}`);
    if (event.type === "seen") seen = `seen after ${Math.round(event.afterMs / 1000)} s`;
  };
  const res = await payingFetch(url, init, { spend: wallet, maxZat, onEvent });
  if (!res.ok) throw await failure(res);
  const paid = PaidResponseSchema.parse(await res.json());
  const { height } = paid.call.payment;
  if (seen) console.log(minConfirmations > 0 && height ? `confirmed at block ${height}` : seen);
  console.log(`output: ${paid.output}`);
  console.log(`receipt: ${new URL(paid.receiptUrl, url).href}`);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`error: ${message === "fetch failed" ? "the API is not reachable, check --url" : message}`);
  process.exitCode = 1;
});

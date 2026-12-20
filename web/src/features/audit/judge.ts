// npm run verify:judge: what anyone can check about the live site and its payments, with no key and no daemon.
import path from "node:path";
import { parseArgs } from "node:util";
import { CallPublicSchema } from "@/features/payments";
import { PaymentChallengeSchema, PRICE_LIST_PATH, PriceListSchema } from "@/features/paywall";
import { checkAddress, parsePaymentUri } from "@/lib/zcash";
import { checkMined } from "./check";
import { callMemo, readEvidence, type EvidenceEntry } from "./schema";

const LIVE_URL = "https://z402.anxchywl.dev";
const TIMEOUT_MS = 20_000;

type Io = { out: (text: string) => void; fetch: typeof fetch };
type Ask = (route: string, init?: RequestInit) => Promise<Response>;
/** Returns what was seen, or throws a plain reason. */
type Check = { name: string; run: () => Promise<string> };

function must(ok: boolean, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}

async function readJson(res: Response): Promise<unknown> {
  return res.json().catch(() => Promise.reject(new Error(`the answer ${res.status} is not JSON`)));
}

function siteChecks(ask: Ask): Check[] {
  return [
    {
      name: "the live site answers and reads the Zcash chain",
      async run() {
        const res = await ask("/api/health");
        must(res.status === 200, `/api/health answered ${res.status}`);
        const { chain } = (await readJson(res)) as { chain?: { source?: unknown; network?: unknown; tipHeight?: unknown } };
        must(chain?.source === "zecd", "the site serves fixture data, not the chain");
        return `${chain.network === "main" ? "mainnet" : "testnet"}, block ${Number(chain.tipHeight)}`;
      },
    },
    {
      name: "an unpaid request gets a 402 with a valid price, address and memo",
      async run() {
        const prices = PriceListSchema.safeParse(await readJson(await ask(PRICE_LIST_PATH))).data;
        const listed = prices?.paid.find((offer) => offer.path === "/api/summarize");
        must(listed !== undefined, "the price list does not name /api/summarize");
        const res = await ask("/api/summarize", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: "verify:judge asks for a price and does not pay." }),
        });
        must(res.status !== 429, "too many requests from this address, wait a minute and run it again");
        must(res.status === 402, `the answer is ${res.status}, not 402`);
        const challenge = PaymentChallengeSchema.safeParse(await readJson(res)).data?.accepts[0];
        must(challenge !== undefined, "the body is not a payment challenge");
        const { payTo, maxAmountRequired, extra } = challenge;
        const amountZat = Number(maxAmountRequired);
        must(amountZat === listed.priceZat, "the price differs from the price list");
        must(checkAddress(payTo, extra.network).ok, "the address is not a valid shielded address");
        must(extra.memo === callMemo(extra.callId), "the memo does not name the call");
        const link = parsePaymentUri(extra.uri, extra.network);
        const same = link.address === payTo && link.amountZat === amountZat && link.memo === extra.memo;
        must(same, "the payment link differs from the challenge");
        return `${amountZat} zat, memo ${extra.memo}`;
      },
    },
  ];
}

function paymentCheck(entry: EvidenceEntry, fetchImpl: typeof fetch): Check {
  const kind = `${entry.network === "main" ? "mainnet" : "testnet"} ${entry.kind === "topup" ? "top-up" : "payment"}`;
  return {
    name: `${kind} ${entry.txid.slice(0, 12)} is mined and fully shielded`,
    async run() {
      const { status, detail, shielded } = await checkMined(entry, fetchImpl);
      must(status === "pass", detail);
      must(shielded === true, "it has a transparent part or uses two pools");
      return `height ${entry.height}`;
    },
  };
}

function receiptCheck({ callId, amountZat }: EvidenceEntry, ask: Ask): Check {
  return {
    name: `receipt ${callId} says paid and served`,
    async run() {
      const page = await ask(`/calls/${callId}`);
      must(page.status === 200, `the page answered ${page.status}`);
      const call = CallPublicSchema.safeParse(await readJson(await ask(`/api/calls/${callId}`))).data;
      must(call?.id === callId, "the receipt data is missing or malformed");
      must(call.servedAt !== null, "the call is not served");
      must(call.payment.paidZat === amountZat, `it says ${call.payment.paidZat} zat, the evidence says ${amountZat} zat`);
      return `${amountZat} zat`;
    },
  };
}

/** Prints one numbered line per check. 0 only when every check passed. */
export async function judgeCli(args: string[], io: Io): Promise<number> {
  const { values } = parseArgs({
    args,
    options: { url: { type: "string", default: LIVE_URL }, file: { type: "string", default: "../docs/evidence.json" } },
  });
  must(URL.canParse(values.url), "--url is not a URL");
  const { origin } = new URL(values.url);
  const { entries } = await readEvidence(path.resolve(process.cwd(), values.file), "nothing was checked");
  must(entries.length > 0, "the evidence has no entries; nothing was checked");
  const ask: Ask = (route, init) =>
    io.fetch(`${origin}${route}`, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() =>
      Promise.reject(new Error("the site did not answer")),
    );
  const checks = [
    ...siteChecks(ask),
    ...entries.map((entry) => paymentCheck(entry, io.fetch)),
    ...entries.filter(({ kind, network }) => kind === "call" && network === "test").map((entry) => receiptCheck(entry, ask)),
  ];

  io.out(`Checking ${origin} and ${entries.length} recorded transactions. No key, no payment.`);
  let passed = 0;
  // one at a time, to stay gentle on the public explorer
  for (const [i, { name, run }] of checks.entries()) {
    const line = await run().then(
      (seen) => {
        passed++;
        return `PASS  ${name}: ${seen}`;
      },
      (err: unknown) => `FAIL  ${name}: ${err instanceof Error ? err.message : "unknown error"}`,
    );
    // a reason can quote the site, and control characters could overwrite a line in a terminal
    io.out(`${String(i + 1).padStart(2)}. ${line.replace(/\p{C}/gu, " ")}`);
  }
  io.out(`${passed} of ${checks.length} checks passed`);
  io.out("Not checked: amounts and memos on the chain, which only our viewing key shows, and the receipt of the mainnet sale, which is not on this testnet site.");
  return passed === checks.length ? 0 : 1;
}

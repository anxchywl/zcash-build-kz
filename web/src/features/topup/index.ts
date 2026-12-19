// The Overpay top-up CLI that scripts/topup.ts starts. It spends real mainnet ZEC.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { NotesPendingError, zecdSpendClient } from "@/features/agent";
import { createFixtureClient, createLiveClient, type OverpayClient } from "@/features/overpay";
import { listTopups, recordTopup, TopupSchema } from "@/features/payments";
import { env, overpayConfig, zecdMainConfig } from "@/lib/env";
import { ChainRpcError, ChainUnavailableError, checkAddress, formatZec } from "@/lib/zcash";
import { zecdClient } from "@/lib/zcash/zecd-client";
import { earnedByCalls, fetchRate, planTopup, topupFeeZat, WaitingError } from "./plan";

const USAGE =
  "usage: npm run topup -- [--from-calls id,id] [--dry-run], or npm run topup -- --record TXID after a top-up with an unknown result";
const FIXTURE_LABEL = "fixture Overpay data, nothing is sent";
const MEMO = "z402:topup";
const EXPLORER = "https://zecblock.com/tx/";
const SEND_TIMEOUT_MS = 300_000;
const INSUFFICIENT_FUNDS = -6;
// Overpay shows the credits only after a few blocks; until then the old balance invites a second top-up
const COOLDOWN_SECONDS = 30 * 60;

type Print = (text: string) => void;
export type TopupIo = { out: Print; err: Print };

const now = () => Math.floor(Date.now() / 1000);

/** Written before sending and removed once the result is known, so no run can pay a second time. */
const PendingSchema = TopupSchema.omit({ txid: true });
type Pending = ReturnType<typeof PendingSchema.parse>;
const pendingPath = () => path.join(process.cwd(), ".data", "topup-pending.json");

async function readPending(): Promise<string | null> {
  return readFile(pendingPath(), "utf8").catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return null;
    throw err;
  });
}

const recoverySteps = () =>
  "Do not pay again yet. Look at the transactions of the treasury wallet first. If the payment is there, run: " +
  "npm run topup -- --record TXID. If it is still not there after an hour, when it can no longer be mined, " +
  `delete ${pendingPath()} and start over`;

function readArgs(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      "from-calls": { type: "string" },
      "dry-run": { type: "boolean", default: false },
      record: { type: "string" },
    },
  });
  const { record, "from-calls": list, "dry-run": dryRun } = values;
  if (record !== undefined && (list !== undefined || dryRun)) throw new Error(`--record runs on its own. ${USAGE}`);
  if (record !== undefined && !/^[0-9a-f]{64}$/.test(record)) throw new Error(`--record needs a txid. ${USAGE}`);
  const callIds = list === undefined ? [] : list.split(",").map((id) => id.trim());
  if (callIds.some((id) => !/^[a-z0-9]{12}$/.test(id))) throw new Error(`--from-calls needs call ids split by commas. ${USAGE}`);
  if (new Set(callIds).size !== callIds.length) throw new Error("--from-calls names the same call twice");
  return { callIds, dryRun, record };
}

/** Records a payment a human found in the treasury wallet. Sends nothing. */
async function recordByHand(txid: string, out: Print): Promise<void> {
  const raw = await readPending();
  if (raw === null) throw new Error("no top-up is waiting for its result, so there is nothing to record");
  const pending = PendingSchema.parse(JSON.parse(raw));
  if (!(await listTopups()).some((t) => t.txid === txid)) await recordTopup({ ...pending, txid });
  await rm(pendingPath());
  out(`recorded: ${formatZec(pending.amountZat)} ZEC, txid ${txid}`);
}

async function assertNoRecentTopup(): Promise<void> {
  const recent = (await listTopups()).find((t) => t.network === "main" && now() - t.at < COOLDOWN_SECONDS);
  if (recent) {
    const until = new Date((recent.at + COOLDOWN_SECONDS) * 1000).toISOString();
    throw new Error(`a top-up was sent less than 30 minutes ago, its credits may not show yet: txid ${recent.txid}. Try again after ${until}`);
  }
}

async function payee(client: OverpayClient): Promise<{ address: string; requiredConfirmations: number }> {
  const { address: raw, requiredConfirmations } = await client.allowanceAddress();
  const address = raw.trim();
  const check = checkAddress(address, "main");
  if (!check.ok) throw new Error(`the Overpay allowance address is not a mainnet unified address (${check.reason})`);
  return { address, requiredConfirmations };
}

/** zecd can report other failures after it already handed the transaction to the network. */
const nothingSent = (err: unknown) =>
  err instanceof ChainUnavailableError || (err instanceof ChainRpcError && err.code === INSUFFICIENT_FUNDS);

/** The only function that gets a wallet. It takes the live Overpay client, never the fixture one. */
async function pay(live: OverpayClient, topup: Pending, feeZat: number, out: Print): Promise<void> {
  const { address, requiredConfirmations } = await payee(live);
  if (address === (await createFixtureClient().allowanceAddress()).address) {
    throw new Error("Overpay returned the address of our fixture, check OVERPAY_API_URL");
  }
  const cfg = zecdMainConfig();
  if (!checkAddress(await zecdClient(cfg, "main").newAddress(), "main").ok) {
    throw new Error("the treasury wallet is not on mainnet, check ZECD_MAIN_RPC_URL");
  }
  // one look at the notes: waiting here for 10 confirmations would keep the terminal busy for minutes
  await zecdSpendClient(cfg, { timeoutMs: 0 })
    .waitForNotes(topup.amountZat + feeZat)
    .catch(waitingOrRethrow);

  await mkdir(path.dirname(pendingPath()), { recursive: true });
  await writeFile(pendingPath(), JSON.stringify(topup), { flag: "wx", mode: 0o600 }).catch((err: NodeJS.ErrnoException) => {
    throw err.code === "EEXIST" ? new Error("another top-up is running, nothing was sent by this one") : err;
  });
  // another run may have paid and finished since this one started
  await assertNoRecentTopup().catch(async (err) => {
    await rm(pendingPath());
    throw err;
  });
  let txid: string;
  try {
    out(`sending to ${address}`);
    const wallet = zecdSpendClient(cfg, { timeoutMs: SEND_TIMEOUT_MS });
    ({ txid } = await wallet.send({ address, amountZat: topup.amountZat, memo: MEMO }));
  } catch (err) {
    if (!nothingSent(err)) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(`the top-up may have been sent: ${reason}. ${recoverySteps()}`);
    }
    await rm(pendingPath());
    return waitingOrRethrow(err);
  }
  out(`sent: ${formatZec(topup.amountZat)} ZEC, txid ${txid}`);
  out(`explorer: ${EXPLORER}${txid}`);
  try {
    await recordTopup({ ...topup, txid });
    await rm(pendingPath());
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`the payment went out but was not recorded: ${reason}. Do not pay again. Fix that, then run: npm run topup -- --record ${txid}`);
  }
  out(`recorded. Overpay adds the credits after ${requiredConfirmations} confirmations, this command does not wait for them`);
}

function waitingOrRethrow(err: unknown): never {
  if (err instanceof NotesPendingError) throw new WaitingError("the treasury notes are not deep enough to spend");
  throw err;
}

async function run(args: string[], out: Print): Promise<void> {
  const { callIds, dryRun, record } = readArgs(args);
  if (record !== undefined) return recordByHand(record, out);
  if ((await readPending()) !== null) throw new Error(`an earlier top-up has no known result. ${recoverySteps()}`);
  await assertNoRecentTopup();

  const live = env().OVERPAY_SOURCE === "live" ? createLiveClient({ config: overpayConfig() }) : null;
  const overpay = live ?? createFixtureClient();
  const { balanceCents } = await overpay.balance();
  const { TOPUP_THRESHOLD_CENTS: thresholdCents, TOPUP_AMOUNT_CENTS: amountCents } = env();
  out(`Overpay balance: ${balanceCents} cents, threshold ${thresholdCents}`);

  const low = balanceCents < thresholdCents;
  const earned = low && callIds.length > 0 ? await earnedByCalls(callIds) : null;
  const rate = low ? await fetchRate() : null;
  if (rate) out(`rate: 1 ZEC = ${rate.usdPerZec} USD, CoinGecko, ${new Date(rate.rateAt * 1000).toISOString()}`);
  const plan = planTopup({
    balanceCents,
    thresholdCents,
    amountCents,
    now: now(),
    usdPerZec: rate?.usdPerZec ?? null,
    rateAt: rate?.rateAt ?? null,
    earnedZat: earned?.earnedZat,
  });
  if (plan.action === "skip") return out(`nothing to do: ${plan.reason}`);

  const feeZat = earned?.feeZat ?? topupFeeZat(1);
  const source = earned ? `earned by ${callIds.join(", ")}` : "from the treasury";
  out(`plan: send ${formatZec(plan.amountZat)} ZEC (${plan.amountCents} cents) plus ${formatZec(feeZat)} fee, ${source}`);
  out(`to: ${(await payee(overpay)).address}`);
  if (dryRun || live === null) return out("stopped before sending");

  const { amountZat } = plan;
  await pay(live, { network: "main", amountZat, amountCents: plan.amountCents, at: now(), fundedByCallIds: callIds }, feeZat, out);
}

/** Runs the top-up CLI and returns its exit code. Only OVERPAY_SOURCE=live without --dry-run can pay. */
export async function topupCli(args: string[], io: Partial<TopupIo> = {}): Promise<number> {
  const { out = console.log, err = console.error } = io;
  // a hand-recorded txid is a real payment, whatever the Overpay source is
  const real = env().OVERPAY_SOURCE === "live" || args.includes("--record");
  const label = real ? "" : `${FIXTURE_LABEL}: `;
  // control characters in an answer from outside could rewrite lines in a terminal
  const printer = (print: Print): Print => (text) => print(label + text.replace(/[\p{Cc}\u2028\u2029]/gu, " "));
  try {
    await run(args, printer(out));
    return 0;
  } catch (error) {
    if (error instanceof WaitingError) {
      printer(out)(`waiting for confirmations: ${error.message}. Nothing was sent, run this again later`);
      return 0;
    }
    printer(err)(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

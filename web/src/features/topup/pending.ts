// Guards against paying twice: the file of a top-up with an open result, and the pause after a sent one.
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { listCalls, listTopups, recordTopup, TopupSchema } from "@/features/payments";
import { formatZec } from "@/lib/zcash";

// Overpay shows the credits only after a few blocks; until then the old balance invites a second top-up
const COOLDOWN_SECONDS = 30 * 60;

const now = () => Math.floor(Date.now() / 1000);

/** Written before sending and removed once the result is known, so no run can pay a second time. */
const PendingSchema = TopupSchema.omit({ txid: true });
export type Pending = ReturnType<typeof PendingSchema.parse>;
export const pendingPath = () => path.join(process.cwd(), ".data", "topup-pending.json");

export async function readPending(): Promise<string | null> {
  return readFile(pendingPath(), "utf8").catch((err: NodeJS.ErrnoException) => {
    if (err.code === "ENOENT") return null;
    throw err;
  });
}

export const recoverySteps = () =>
  "Do not pay again yet. Look at the transactions of the treasury wallet first. If the payment is there, run: " +
  "npm run topup -- --record TXID. If it is still not there after an hour, when it can no longer be mined, " +
  `delete ${pendingPath()} and start over`;

/** Records a payment a human found in the treasury wallet. Sends nothing. */
export async function recordByHand(txid: string, out: (text: string) => void): Promise<void> {
  const raw = await readPending();
  if (raw === null) throw new Error("no top-up is waiting for its result, so there is nothing to record");
  const pending = PendingSchema.parse(JSON.parse(raw));
  const stored = (await listTopups()).find((t) => t.txid === txid);
  // the same time and amount mean this very top-up was saved and only the cleanup failed
  if (stored && (stored.at !== pending.at || stored.amountZat !== pending.amountZat)) {
    throw new Error(`txid ${txid} belongs to an earlier top-up, so the result of this one is still unknown. ${recoverySteps()}`);
  }
  if ((await listCalls()).some((call) => call.payment.txids.includes(txid))) {
    throw new Error(`txid ${txid} paid a call, it is not a top-up, so the result of this one is still unknown. ${recoverySteps()}`);
  }
  if (!stored) await recordTopup({ ...pending, txid });
  await rm(pendingPath());
  out(`recorded: ${formatZec(pending.amountZat)} ZEC, txid ${txid}`);
}

export async function assertNoRecentTopup(): Promise<void> {
  const recent = (await listTopups()).find((t) => t.network === "main" && now() - t.at < COOLDOWN_SECONDS);
  if (recent) {
    const until = new Date((recent.at + COOLDOWN_SECONDS) * 1000).toISOString();
    throw new Error(`a top-up was sent less than 30 minutes ago, its credits may not show yet: txid ${recent.txid}. Try again after ${until}`);
  }
}

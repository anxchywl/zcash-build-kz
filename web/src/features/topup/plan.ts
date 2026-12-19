import { z } from "zod";
import { getCall, listTopups } from "@/features/payments";
import { env } from "@/lib/env";
import { assertZat, formatZec, getChainClient, ZAT_PER_ZEC } from "@/lib/zcash";

export const MIN_TOPUP_CENTS = 100;
export const RATE_MAX_AGE_SECONDS = 10 * 60;
export const MIN_CONFIRMATIONS = 10;
// A rate outside this range is a broken feed, not a market move (ZEC was at 666 USD on 19 Dec 2026).
const SANE_USD = { min: 100, max: 3000 };
const CLOCK_SKEW_SECONDS = 60;
const RATE_URL =
  "https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=usd&include_last_updated_at=true";
const RATE_TIMEOUT_MS = 10_000;
const ACTION_FEE_ZAT = 5000;
const MICRO_USD = 1_000_000;

const RateSchema = z.object({ zcash: z.object({ usd: z.number(), last_updated_at: z.number().int().positive() }) });
export type Rate = { usdPerZec: number; rateAt: number };

/** The funds are there but not deep enough yet. Nothing was sent; running again later is safe. */
export class WaitingError extends Error {}

/** ZEC/USD from CoinGecko, with CoinGecko's own time for it in unix seconds. */
export async function fetchRate(): Promise<Rate> {
  const res = await fetch(RATE_URL, { signal: AbortSignal.timeout(RATE_TIMEOUT_MS), cache: "no-store" }).catch(() => null);
  if (!res?.ok) throw new Error(`no ZEC/USD rate: CoinGecko ${res ? `answered ${res.status}` : "is not reachable"}`);
  const body = RateSchema.safeParse(await res.json().catch(() => null));
  if (!body.success) throw new Error("no ZEC/USD rate: CoinGecko answered in an unknown shape");
  return { usdPerZec: body.data.zcash.usd, rateAt: body.data.zcash.last_updated_at };
}

export type PlanInput = {
  balanceCents: number;
  thresholdCents: number;
  amountCents: number;
  /** null when there is no rate */
  usdPerZec: number | null;
  rateAt: number | null;
  now: number;
  /** What named calls earned, fee already taken off. It replaces amountCents as the amount. */
  earnedZat?: number;
};
export type TopupPlan = { action: "skip"; reason: string } | { action: "send"; amountZat: number; amountCents: number };

function checkedMicroUsd({ usdPerZec, rateAt, now }: PlanInput): bigint {
  if (usdPerZec === null || rateAt === null) throw new Error("the ZEC/USD rate is missing");
  if (!(usdPerZec >= SANE_USD.min && usdPerZec <= SANE_USD.max)) {
    throw new Error(`the ZEC/USD rate ${usdPerZec} is outside ${SANE_USD.min} to ${SANE_USD.max} and looks wrong`);
  }
  const age = now - rateAt;
  if (!(age >= -CLOCK_SKEW_SECONDS)) throw new Error("the ZEC/USD rate is dated in the future, check the clock");
  if (age > RATE_MAX_AGE_SECONDS) throw new Error(`the ZEC/USD rate is ${Math.floor(age / 60)} minutes old, the limit is 10`);
  return BigInt(Math.round(usdPerZec * MICRO_USD));
}

/**
 * Decides whether to top up and with how much. Throws when an input cannot be trusted. Cents become
 * zatoshi rounded up, so the amount is never worth less than asked (by one zatoshi at most);
 * zatoshi become cents rounded down, so the record never overstates them.
 */
export function planTopup(input: PlanInput): TopupPlan {
  const { balanceCents, thresholdCents, amountCents, earnedZat } = input;
  if (!Number.isFinite(balanceCents) || balanceCents < 0 || !Number.isFinite(thresholdCents)) {
    throw new Error("the Overpay balance or the threshold is not a number of cents");
  }
  if (balanceCents >= thresholdCents) {
    return { action: "skip", reason: `the balance of ${balanceCents} cents is not under the threshold of ${thresholdCents}` };
  }
  const microUsd = checkedMicroUsd(input);
  const zatPerZec = BigInt(ZAT_PER_ZEC);
  const microPerCent = BigInt(MICRO_USD / 100);

  if (earnedZat !== undefined) {
    const worthCents = Number((BigInt(assertZat(earnedZat)) * microUsd) / (zatPerZec * microPerCent));
    if (worthCents < MIN_TOPUP_CENTS) {
      throw new Error(`the calls earned ${formatZec(earnedZat)} ZEC after the fee, worth ${worthCents} cents; the minimum is ${MIN_TOPUP_CENTS}`);
    }
    return { action: "send", amountZat: earnedZat, amountCents: worthCents };
  }
  if (!Number.isSafeInteger(amountCents) || amountCents < MIN_TOPUP_CENTS) {
    throw new Error(`the top-up must be a whole number of cents, at least ${MIN_TOPUP_CENTS}`);
  }
  const amountZat = Number((BigInt(amountCents) * microPerCent * zatPerZec + microUsd - BigInt(1)) / microUsd);
  return { action: "send", amountZat: assertZat(amountZat), amountCents };
}

/** ZIP-317 fee of one payment that spends this many notes; change makes it at least two actions. */
export const topupFeeZat = (notes: number) => ACTION_FEE_ZAT * Math.max(2, notes);

/**
 * What the named mainnet calls earned, minus the fee to send it on. Confirmations come from the
 * watch-only wallet, not from the store: the stored payment has no depth, and refreshCall leaves a
 * call alone an hour after it was served. Counts the ZEC that arrived, not the price, because an
 * overpayment is in the treasury too.
 */
export async function earnedByCalls(ids: string[]): Promise<{ earnedZat: number; feeZat: number }> {
  if (env().ZCASH_NETWORK !== "main" || env().CHAIN_SOURCE !== "zecd") {
    throw new Error("--from-calls reads the mainnet watch wallet: set ZCASH_NETWORK=main and CHAIN_SOURCE=zecd");
  }
  const funded = new Map((await listTopups()).flatMap((t) => (t.fundedByCallIds ?? []).map((id) => [id, t.txid])));
  const calls = [];
  for (const id of ids) {
    const call = await getCall(id);
    if (!call) throw new Error(`call ${id} does not exist in this store`);
    if (funded.has(id)) throw new Error(`call ${id} already paid for the top-up ${funded.get(id)}`);
    if (call.network !== "main") throw new Error(`call ${id} is a testnet call, its earnings are not real ZEC`);
    if (call.servedAt === null) throw new Error(`call ${id} was not served, so its payment is not earned yet`);
    calls.push(call);
  }

  const chain = getChainClient();
  const status = await chain.status();
  if (chain.source !== "zecd" || status.network !== "main") throw new Error("the watch wallet is not on mainnet");
  if (!status.ready) throw new Error("the mainnet watch wallet is still syncing, try again later");

  const notes: number[] = [];
  for (const { id, address, amountZat } of calls) {
    const payments = (await chain.listIncoming({ address })).filter((tx) => tx.amountZat > 0);
    const total = (list: typeof payments) => list.reduce((sum, tx) => sum + tx.amountZat, 0);
    const deep = payments.filter((tx) => tx.height !== null && tx.confirmations >= MIN_CONFIRMATIONS);
    if (total(payments) < amountZat) {
      throw new Error(`the chain shows ${formatZec(total(payments))} of ${formatZec(amountZat)} ZEC for call ${id}`);
    }
    if (total(deep) < amountZat) {
      const depth = Math.min(...payments.map((tx) => tx.confirmations));
      throw new WaitingError(`the payment of call ${id} has ${depth} of ${MIN_CONFIRMATIONS}`);
    }
    notes.push(...deep.map((tx) => tx.amountZat));
  }
  const feeZat = topupFeeZat(notes.length);
  const earnedZat = notes.reduce((sum, zat) => sum + zat, 0) - feeZat;
  if (earnedZat <= 0) throw new Error("the calls earned less than the network fee");
  return { earnedZat: assertZat(earnedZat), feeZat };
}

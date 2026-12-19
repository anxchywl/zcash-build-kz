import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCall, getCall, isPaid, markServed, refreshCall, type Call } from "@/features/payments";
import { applyIncoming } from "@/features/payments/match";
import { writeStore } from "@/features/payments/store";
import { ChainRpcError, ChainUnavailableError, type IncomingTx } from "@/lib/zcash";

const chain = vi.hoisted(() => ({ source: "zecd", status: vi.fn(), newAddress: vi.fn(), listIncoming: vi.fn(), getIncoming: vi.fn() }));
vi.mock("@/lib/zcash", async (original) => ({
  ...(await original<typeof import("@/lib/zcash")>()),
  getChainClient: () => chain,
}));

const T0 = 1_797_700_000;
const A = "a".repeat(64);
const B = "b".repeat(64);
const base: Call = {
  id: "abcdefghijkl",
  route: "summarize",
  network: "test",
  address: "utest1call",
  amountZat: 100_000,
  memo: "z402:abcdefghijkl",
  requestHash: "c".repeat(64),
  minConfirmations: 0,
  createdAt: T0,
  expiresAt: T0 + 600,
  payment: { status: "requested", paidZat: 0, txids: [], seenAt: null, confirmedAt: null, height: null, late: false },
  servedAt: null,
  result: null,
};
const tx = (over: Partial<IncomingTx> = {}): IncomingTx => ({
  txid: A, address: base.address, amountZat: 100_000, memo: base.memo, height: null, confirmations: 0, seenAt: T0 + 4, ...over,
});
const mined = (confirmations: number, over: Partial<IncomingTx> = {}) => tx({ height: 500, confirmations, ...over });
const after = (call: Call, txs: IncomingTx[], at = T0 + 60): Call => ({ ...call, payment: applyIncoming(call, txs, at) });
const needs = (minConfirmations: number): Call => ({ ...base, minConfirmations });

describe("applyIncoming statuses", () => {
  it("requested: nothing yet, up to and including the expiry second", () => {
    expect(applyIncoming(base, [], base.expiresAt)).toEqual(base.payment);
  });
  it("expired: nothing after the expiry", () => {
    expect(applyIncoming(base, [], base.expiresAt + 1)).toEqual({ ...base.payment, status: "expired" });
  });
  it("seen: enough in the mempool, paid at 0 confirmations", () => {
    const call = after(base, [tx()]);
    expect(call.payment).toEqual({
      status: "seen", paidZat: 100_000, txids: [A], seenAt: T0 + 4, confirmedAt: null, height: null, late: false,
    });
    expect(isPaid(call)).toBe(true);
  });
  it("seen but not paid: the same mempool payment when the call needs 1 confirmation", () => {
    const call = after(needs(1), [tx()]);
    expect(call.payment.status).toBe("seen");
    expect(isPaid(call)).toBe(false);
    expect(isPaid(after(call, [mined(1)]))).toBe(true);
  });
  it("confirmed: 1 confirmation is enough for minConfirmations 0 and 1", () => {
    for (const min of [0, 1]) {
      const call = after(needs(min), [mined(1)]);
      expect(call.payment).toMatchObject({ status: "confirmed", height: 500, confirmedAt: T0 + 60 });
      expect(isPaid(call)).toBe(true);
    }
  });
  it("mined with fewer confirmations than needed: seen with a height, not paid", () => {
    const call = after(needs(3), [mined(2)]);
    expect(call.payment).toMatchObject({ status: "seen", height: 500, confirmedAt: null });
    expect(isPaid(call)).toBe(false);
    expect(after(call, [mined(3)]).payment.status).toBe("confirmed");
  });
  it("underpaid: in the mempool, mined, and after the expiry", () => {
    for (const t of [tx({ amountZat: 99_999 }), mined(20, { amountZat: 99_999 })]) {
      const call = after(base, [t], base.expiresAt + 100);
      expect(call.payment).toMatchObject({ status: "underpaid", paidZat: 99_999, height: null, confirmedAt: null });
      expect(isPaid(call)).toBe(false);
    }
  });
});

describe("applyIncoming amounts", () => {
  it("overpaid keeps the full amount", () => {
    const payment = applyIncoming(base, [mined(1, { amountZat: 150_000 })], T0 + 60);
    expect(payment).toMatchObject({ status: "confirmed", paidZat: 150_000 });
  });
  it("paid twice counts both and lists both txids in order of arrival", () => {
    const payment = applyIncoming(base, [tx(), tx({ txid: B, seenAt: T0 + 2 })], T0 + 60);
    expect(payment).toMatchObject({ paidZat: 200_000, txids: [B, A], seenAt: T0 + 2 });
  });
  it("a second payment completes an underpaid call", () => {
    const first = tx({ amountZat: 60_000 });
    const call = after(after(base, [first]), [first, tx({ txid: B, amountZat: 40_000 })]);
    expect(call.payment).toMatchObject({ status: "seen", txids: [A, B] });
  });
  it("is only seen while the price is reached with the help of a mempool payment", () => {
    const call = after(needs(1), [mined(5, { amountZat: 60_000 }), tx({ txid: B, amountZat: 40_000 })]);
    expect(call.payment).toMatchObject({ status: "seen", paidZat: 100_000, height: null });
    expect(isPaid(call)).toBe(false);
  });
  it("stays confirmed while an extra payment is still in the mempool", () => {
    const payment = applyIncoming(base, [mined(1), tx({ txid: B })], T0 + 60);
    expect(payment).toMatchObject({ status: "confirmed", paidZat: 200_000, height: 500 });
  });
  it("reports the block in which the sum reached the price", () => {
    const txs = [mined(9, { amountZat: 60_000 }), mined(5, { txid: B, amountZat: 60_000, height: 504 })];
    expect(applyIncoming(base, txs, T0 + 60).height).toBe(504);
  });
  it("adds up two outputs of one transaction and lists its txid once", () => {
    const half = tx({ amountZat: 50_000 });
    expect(applyIncoming(base, [half, half], T0 + 60)).toMatchObject({ status: "seen", paidZat: 100_000, txids: [A] });
  });
  it("ignores zero outputs, other addresses and payments far older than the call", () => {
    const txs = [tx({ amountZat: 0 }), tx({ address: "utest1other" }), tx({ seenAt: T0 - 7201 })];
    expect(applyIncoming(base, txs, T0 + 60)).toEqual(base.payment);
  });
});

describe("applyIncoming over time", () => {
  it("late: a first payment after the expiry still counts", () => {
    const call = after(base, [tx({ seenAt: T0 + 601 })], T0 + 602);
    expect(call.payment).toMatchObject({ status: "seen", late: true });
    expect(isPaid(call)).toBe(true);
  });
  it("not late when the first payment was in time and the rest came after the expiry", () => {
    const txs = [tx({ amountZat: 60_000 }), tx({ txid: B, amountZat: 40_000, seenAt: T0 + 700 })];
    expect(applyIncoming(base, txs, T0 + 701)).toMatchObject({ status: "seen", late: false });
  });
  it("keeps seenAt, late and confirmedAt when zecd switches to the block time", () => {
    const seen = after(base, [tx()], T0 + 5);
    const confirmed = after(seen, [mined(1, { seenAt: T0 + 650 })], T0 + 660);
    expect(confirmed.payment).toMatchObject({ seenAt: T0 + 4, late: false, confirmedAt: T0 + 660 });
    expect(after(confirmed, [mined(9, { seenAt: T0 + 650 })], T0 + 900).payment).toEqual(confirmed.payment);
  });
  it("confirmedAt is the block time, however late we look", () => {
    const seen = after(base, [tx()], T0 + 5);
    const late = after(seen, [mined(50, { minedAt: T0 + 80 })], T0 + 4000);
    expect(late.payment.confirmedAt).toBe(T0 + 80);
    const wrong = { ...late, payment: { ...late.payment, confirmedAt: T0 + 4000 } };
    expect(after(wrong, [mined(60, { minedAt: T0 + 80 })], T0 + 5000).payment.confirmedAt).toBe(T0 + 80);
  });
  it("confirmedAt is the block in which the price was reached, and stays between seenAt and now", () => {
    const first = mined(9, { amountZat: 60_000, minedAt: T0 + 40 });
    const rest = mined(2, { txid: B, amountZat: 40_000, height: 507, seenAt: T0 + 400, minedAt: T0 + 500 });
    expect(applyIncoming(base, [first, rest], T0 + 600)).toMatchObject({ height: 507, confirmedAt: T0 + 500 });
    expect(applyIncoming(base, [mined(1, { minedAt: T0 - 30 })], T0 + 60).confirmedAt).toBe(T0 + 4);
    expect(applyIncoming(base, [mined(1, { minedAt: T0 + 90 })], T0 + 60).confirmedAt).toBe(T0 + 60);
  });
  it("a call that needs more than one confirmation keeps the moment we noticed", () => {
    const call = after(needs(3), [mined(3, { minedAt: T0 + 20 })], T0 + 300);
    expect(call.payment.confirmedAt).toBe(T0 + 300);
    expect(after(call, [mined(8, { minedAt: T0 + 20 })], T0 + 900).payment.confirmedAt).toBe(T0 + 300);
  });
  it("keeps seenAt between the creation of the call and now", () => {
    expect(applyIncoming(base, [mined(1, { seenAt: T0 - 90 })], T0 + 60).seenAt).toBe(T0);
    expect(applyIncoming(base, [mined(1, { seenAt: T0 + 900 })], T0 + 60)).toMatchObject({ seenAt: T0 + 60, late: false });
  });
  it("reorg drop: back to requested or expired, and no longer paid", () => {
    const call = after(base, [mined(1)]);
    expect(after(call, []).payment).toEqual(base.payment);
    expect(after(call, [], T0 + 601).payment.status).toBe("expired");
    expect(isPaid(after(call, []))).toBe(false);
  });
  it("reorg back to the mempool: seen again without a confirmation time", () => {
    const call = after(base, [mined(1)]);
    expect(after(call, [tx()]).payment).toMatchObject({ status: "seen", seenAt: T0 + 4, confirmedAt: null, height: null });
  });
  it("takes the time of the payment that is left when the first of two is dropped", () => {
    const second = tx({ txid: B, seenAt: T0 + 30 });
    const call = after(after(base, [tx(), second]), [second]);
    expect(call.payment).toMatchObject({ txids: [B], seenAt: T0 + 30, paidZat: 100_000 });
  });
});

describe("refreshCall", () => {
  const result = { model: "test-model", costCents: 0.2, output: "text" };
  const now = () => Math.floor(Date.now() / 1000);
  const create = () =>
    createCall({ route: "summarize", amountZat: 100_000, requestHash: "c".repeat(64), minConfirmations: 0, ttlSeconds: 600 });
  const edit = (id: string, change: Partial<Call>) =>
    writeStore((store) => void Object.assign(store.calls.find((c) => c.id === id)!, change));
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "z402-"));
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    chain.status.mockReset().mockResolvedValue({ network: "test", source: "zecd", tipHeight: 1, ready: true });
    chain.newAddress.mockReset().mockResolvedValue(base.address);
    chain.listIncoming.mockReset().mockResolvedValue([]);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it("stores the payment it finds for the address of the call", async () => {
    const { id } = await create();
    chain.listIncoming.mockResolvedValue([tx({ seenAt: now() })]);
    const call = await refreshCall(id);
    expect(call?.payment.status).toBe("seen");
    expect(await getCall(id)).toEqual(call);
    expect(chain.listIncoming).toHaveBeenCalledWith({ address: base.address });
  });
  it("returns null for an unknown call without reading the chain", async () => {
    expect(await refreshCall("missing00000")).toBeNull();
    expect(chain.status).not.toHaveBeenCalled();
  });
  it("keeps a markServed that ran during the chain read", async () => {
    const { id } = await create();
    chain.listIncoming.mockImplementation(async () => {
      await markServed(id, result);
      return [tx({ seenAt: now() })];
    });
    expect(await refreshCall(id)).toMatchObject({ result, servedAt: expect.any(Number), payment: { status: "seen" } });
  });
  it("keeps servedAt and result when a reorg drops the payment", async () => {
    const { id } = await create();
    chain.listIncoming.mockResolvedValue([tx({ seenAt: now() })]);
    await refreshCall(id);
    const { servedAt } = await markServed(id, result);
    chain.listIncoming.mockResolvedValue([]);
    expect(await refreshCall(id)).toMatchObject({ servedAt, result, payment: { status: "requested", txids: [] } });
  });
  it("skips the chain for confirmed calls served over an hour ago and calls of the other network", async () => {
    const [old, main] = [await create(), await create()];
    await markServed(old.id, result);
    await edit(old.id, { servedAt: now() - 3601, payment: { ...base.payment, status: "confirmed", paidZat: 100_000, txids: [A] } });
    await edit(main.id, { network: "main" });
    expect((await refreshCall(old.id))?.id).toBe(old.id);
    expect((await refreshCall(main.id))?.id).toBe(main.id);
    expect(chain.status).not.toHaveBeenCalled();
  });
  it("corrects a confirmation time that was noticed over an hour after serving, then leaves the call alone", async () => {
    const { id } = await create();
    await markServed(id, result);
    const servedAt = now() - 9000;
    const payment = { ...base.payment, status: "confirmed" as const, paidZat: 100_000, txids: [A], seenAt: servedAt - 5, height: 500 };
    await edit(id, { createdAt: servedAt - 10, expiresAt: servedAt + 590, servedAt, payment: { ...payment, confirmedAt: servedAt + 4000 } });
    chain.listIncoming.mockResolvedValue([mined(90, { seenAt: servedAt - 5, minedAt: servedAt + 60 })]);
    expect((await refreshCall(id))?.payment.confirmedAt).toBe(servedAt + 60);
    await refreshCall(id);
    expect(chain.listIncoming).toHaveBeenCalledTimes(1);
  });
  it("still confirms a payment that was only seen when the call was served hours ago", async () => {
    const { id } = await create();
    chain.listIncoming.mockResolvedValue([tx({ seenAt: now() })]);
    await refreshCall(id);
    await markServed(id, result);
    await edit(id, { servedAt: now() - 7200 });
    chain.listIncoming.mockResolvedValue([mined(3, { seenAt: now() })]);
    expect((await refreshCall(id))?.payment).toMatchObject({ status: "confirmed", height: 500 });
  });
  it("returns a served call as stored while the wallet is syncing or down, and reads the chain again later", async () => {
    const { id } = await create();
    chain.listIncoming.mockResolvedValue([tx({ seenAt: now() })]);
    await refreshCall(id);
    await markServed(id, result);
    const before = await getCall(id);
    chain.status.mockResolvedValueOnce({ ready: false });
    expect(await refreshCall(id)).toEqual(before);
    chain.status.mockRejectedValueOnce(new ChainUnavailableError("zecd is not reachable"));
    expect(await refreshCall(id)).toEqual(before);
    chain.listIncoming.mockResolvedValue([mined(3, { seenAt: now() })]);
    expect((await refreshCall(id))?.payment.status).toBe("confirmed");
  });
  it("throws and changes nothing, not even to expired, when the chain cannot be read", async () => {
    const { id } = await create();
    await edit(id, { createdAt: now() - 700, expiresAt: now() - 100 });
    const before = await getCall(id);
    const failures = [
      () => chain.status.mockResolvedValueOnce({ ready: false }),
      () => chain.status.mockRejectedValueOnce(new ChainUnavailableError("zecd is not reachable")),
      () => chain.listIncoming.mockRejectedValueOnce(new ChainRpcError(-18, "wallet not loaded")),
    ];
    for (const fail of failures) {
      fail();
      await expect(refreshCall(id)).rejects.toBeInstanceOf(ChainUnavailableError);
      expect(await getCall(id)).toEqual(before);
    }
    expect((await refreshCall(id))?.payment.status).toBe("expired");
  });
  describe("simulated payment", () => {
    afterEach(() => {
      chain.source = "zecd";
    });

    it("fixture mode: a new call waits, then is seen without a txid, and stays seen after its expiry", async () => {
      chain.source = "fixture";
      const { id, createdAt } = await create();
      expect((await refreshCall(id))?.payment.status).toBe("requested");
      vi.spyOn(Date, "now").mockReturnValue((createdAt + 5) * 1000);
      const call = await refreshCall(id);
      expect(call?.payment).toMatchObject({ status: "seen", paidZat: 100_000, txids: [], height: null, confirmedAt: null });
      expect(isPaid(call!)).toBe(true);
      vi.spyOn(Date, "now").mockReturnValue((createdAt + 1200) * 1000);
      expect((await refreshCall(id))?.payment).toEqual(call?.payment);
    });

    it("live mode: a call nobody paid is never paid", async () => {
      const { id, createdAt } = await create();
      for (const age of [5, 60, 599]) {
        vi.spyOn(Date, "now").mockReturnValue((createdAt + age) * 1000);
        expect((await refreshCall(id))?.payment).toMatchObject({ status: "requested", paidZat: 0 });
      }
    });
  });
  it("shares one chain read between overlapping refreshes", async () => {
    const { id } = await create();
    await Promise.all([refreshCall(id), refreshCall(id)]);
    expect(chain.listIncoming).toHaveBeenCalledTimes(1);
    await refreshCall(id);
    expect(chain.listIncoming).toHaveBeenCalledTimes(2);
  });
});

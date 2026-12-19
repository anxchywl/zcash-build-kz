import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCall,
  getCall,
  isPaid,
  isPurged,
  listCalls,
  listTopups,
  markServed,
  recordTopup,
  refreshCall,
  toOperator,
  toPublic,
  type Call,
  type PaymentStatus,
} from "@/features/payments";

const input = {
  route: "summarize",
  amountZat: 100_000,
  requestHash: "a".repeat(64),
  minConfirmations: 0,
  ttlSeconds: 900,
};
const result = { model: "test-model", costCents: 0.2, output: "first" };

let dir: string;
const dataDir = () => path.join(dir, ".data");
const storeFile = () => path.join(dataDir(), "z402.json");

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "z402-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(dir, { recursive: true, force: true });
});

describe("createCall", () => {
  it("stores a requested call that reads back the same", async () => {
    const call = await createCall(input);
    expect(call.id).toMatch(/^[a-z0-9]{12}$/);
    expect(call.memo).toBe(`z402:${call.id}`);
    expect(call.expiresAt - call.createdAt).toBe(900);
    expect(call.payment).toMatchObject({ status: "requested", paidZat: 0, txids: [] });
    expect(await getCall(call.id)).toEqual(call);
    expect(await refreshCall(call.id)).toEqual(call);
    expect(await getCall("missing00000")).toBeNull();
  });

  it("gives 100 calls 100 distinct ids", async () => {
    const calls = await Promise.all(Array.from({ length: 100 }, () => createCall(input)));
    expect(new Set(calls.map((c) => c.id)).size).toBe(100);
  });

  it("keeps all 20 concurrent writes and leaves no temp files", async () => {
    const calls = await Promise.all(Array.from({ length: 20 }, () => createCall(input)));
    const stored = await listCalls({ limit: 200 });
    expect(stored.map((c) => c.id).sort()).toEqual(calls.map((c) => c.id).sort());
    expect(await readdir(dataDir())).toEqual(["z402.json"]);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])("rejects amount %s", async (amountZat) => {
    await expect(createCall({ ...input, amountZat })).rejects.toThrow("amountZat");
    expect(await listCalls()).toEqual([]);
  });
});

describe("markServed", () => {
  it("keeps the first result, also when two retries race", async () => {
    const { id } = await createCall(input);
    const [a, b] = await Promise.all([markServed(id, result), markServed(id, { ...result, output: "second" })]);
    expect(a.result?.output).toBe("first");
    expect(b).toEqual(a);
    expect(await getCall(id)).toEqual(a);
  });

  it("fails on an unknown call, and the queue keeps working", async () => {
    await expect(markServed("missing00000", result)).rejects.toThrow("not found");
    await expect(createCall(input)).resolves.toBeTruthy();
  });
});

describe("purge", () => {
  const hoursLater = (hours: number) => {
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + hours * 3_600_000);
  };

  it("keeps the output for 23 hours", async () => {
    const { id } = await createCall(input);
    await markServed(id, result);
    hoursLater(23);
    const call = await getCall(id);
    expect(call?.result?.output).toBe("first");
    expect(isPurged(call!)).toBe(false);
  });

  it("deletes the output after 25 hours, also from the file, and keeps model and cost", async () => {
    const { id } = await createCall(input);
    await markServed(id, { ...result, output: "private summary" });
    hoursLater(25);
    const call = await getCall(id);
    expect(call?.result).toEqual({ ...result, output: "" });
    expect(isPurged(call!)).toBe(true);
    expect(await readFile(storeFile(), "utf8")).not.toContain("private summary");
  });

  it("does not serve a purged call again", async () => {
    const { id } = await createCall(input);
    const { servedAt } = await markServed(id, result);
    hoursLater(25);
    expect(await markServed(id, { ...result, output: "second" })).toMatchObject({ servedAt, result: { output: "" } });
  });

  it("an unserved call is not purged", async () => {
    expect(isPurged(await createCall(input))).toBe(false);
  });
});

describe("isPaid", () => {
  const cases: [PaymentStatus, number, number, boolean][] = [
    ["requested", 0, 0, false],
    ["seen", 100_000, 0, true],
    ["seen", 100_000, 1, false],
    ["confirmed", 100_000, 1, true],
    ["confirmed", 150_000, 0, true],
    ["confirmed", 99_999, 0, false],
    ["underpaid", 99_999, 0, false],
    ["expired", 0, 0, false],
  ];
  it.each(cases)("%s with %i zat at %i min confirmations: %s", async (status, paidZat, minConfirmations, want) => {
    const call = await createCall({ ...input, minConfirmations });
    const paid: Call = { ...call, payment: { ...call.payment, status, paidZat } };
    expect(isPaid(paid)).toBe(want);
  });
});

describe("lists and public view", () => {
  it("lists newest first, 50 by default and 200 at most", async () => {
    const first = await createCall(input);
    await Promise.all(Array.from({ length: 200 }, () => createCall(input)));
    const last = await createCall(input);
    expect(await listCalls()).toHaveLength(50);
    const all = await listCalls({ limit: 1000 });
    expect(all).toHaveLength(200);
    expect(all[0].id).toBe(last.id);
    expect(all.some((c) => c.id === first.id)).toBe(false);
  });

  it("toOperator drops requestHash and the model output", async () => {
    const call = await createCall(input);
    const view = toOperator(await markServed(call.id, result));
    expect(view).not.toHaveProperty("requestHash");
    expect(view.result).toEqual({ model: "test-model", costCents: 0.2 });
    expect(view.address).toBe(call.address);
  });

  it("toPublic also drops the address, memo, txids and block height", async () => {
    const call = await markServed((await createCall(input)).id, result);
    const view = toPublic({ ...call, payment: { ...call.payment, txids: ["c".repeat(64)], height: 4762781 } });
    for (const key of ["requestHash", "address", "memo"]) expect(view).not.toHaveProperty(key);
    expect(view.payment).not.toHaveProperty("txids");
    expect(view.payment).not.toHaveProperty("height");
    expect(view.result).toEqual({ model: "test-model", costCents: 0.2 });
    expect(JSON.stringify(view)).not.toContain(call.address);
  });

  it("records top-ups newest first", async () => {
    const topup = { txid: "b".repeat(64), network: "main" as const, amountZat: 5, amountCents: 100, at: 1 };
    await recordTopup(topup);
    await recordTopup({ ...topup, at: 2 });
    expect((await listTopups()).map((t) => t.at)).toEqual([2, 1]);
  });
});

describe("store file", () => {
  it("treats a missing file as empty", async () => {
    expect(await listCalls()).toEqual([]);
  });

  it.each(["{ broken", '{"calls":[{"id":"x"}],"topups":[]}'])("never resets a damaged file: %s", async (text) => {
    await mkdir(dataDir(), { recursive: true });
    await writeFile(storeFile(), text);
    await expect(listCalls()).rejects.toThrow("is damaged");
    await expect(createCall(input)).rejects.toThrow("is damaged");
    expect(await readFile(storeFile(), "utf8")).toBe(text);
  });
});

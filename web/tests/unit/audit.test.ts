import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  auditCli,
  buildEvidence,
  checkDecrypted,
  checkMined,
  EvidenceSchema,
  evidenceCli,
  runAudit,
  type EvidenceEntry,
} from "@/features/audit";
import { CallSchema, type Call, type Payment, type Topup } from "@/features/payments";
import { ChainUnavailableError, type ChainClient, type IncomingTx } from "@/lib/zcash";
import sampleOrder from "../../fixtures/overpay/order-delivered.json";

const TXID = "1".repeat(64);
const OTHER = "2".repeat(64);
const ID = "testcall0001";
const MAIN_ID = "maincall0001";
const ADDRESS = "utest1syntheticaddressfortests";
const HEIGHT = 4_000_000;

function call(id = ID, over: Partial<Call> = {}, payment: Partial<Payment> = {}): Call {
  return CallSchema.parse({
    id, route: "summarize", network: "test", address: ADDRESS, amountZat: 100_000, memo: `z402:${id}`,
    requestHash: "a".repeat(64), minConfirmations: 0, createdAt: 1000, expiresAt: 1900, servedAt: 1020,
    result: { model: "m", costCents: 0.1, output: "secret model output", overpayOrderId: "order-1" },
    payment: {
      status: "confirmed", paidZat: 120_000, txids: [TXID], seenAt: 1012, confirmedAt: 1090, height: HEIGHT, late: false,
      ...payment,
    },
    ...over,
  });
}
const topup: Topup = { txid: OTHER, network: "main", amountZat: 300_000, amountCents: 100, at: 3000, fundedByCallIds: [MAIN_ID] };
const entry = (over: Partial<EvidenceEntry> = {}): EvidenceEntry => ({
  ...buildEvidence([call()], [], 5000).evidence.entries[0],
  ...over,
});

type Answer = { status?: number; body: unknown } | Error;
/** Answers by URL substring and records the URLs; anything unlisted is a 404 for an unknown txid. */
function explorer(answers: Record<string, Answer>) {
  const urls: string[] = [];
  const fetchImpl = (async (url: string) => {
    urls.push(url);
    const answer = Object.entries(answers).find(([part]) => url.includes(part))?.[1] ?? notFound;
    if (answer instanceof Error) throw answer;
    const text = typeof answer.body === "string" ? answer.body : JSON.stringify(answer.body);
    return new Response(text, { status: answer.status ?? 200 });
  }) as typeof fetch;
  return { fetchImpl, urls };
}
const notFound = { status: 404, body: { status: 404, detail: "Transaction not found" } };
const shieldedParts = {
  inputCount: 0, outputCount: 0, orchardActions: 0, ironwoodActions: 2, saplingSpendCount: 0, saplingOutputCount: 0, hasSprout: false,
  isCoinbase: false,
};
const mined = (data: object = {}, network = "testnet") => ({
  body: {
    data: { txid: TXID, blockHeight: String(HEIGHT), confirmations: 5, isCanonical: true, status: "confirmed", ...shieldedParts, ...data },
    meta: { network },
  },
});

const output = (over: Partial<IncomingTx> = {}): IncomingTx => ({
  txid: TXID, address: ADDRESS, amountZat: 120_000, memo: `z402:${ID}`, height: HEIGHT, confirmations: 5, seenAt: 1012, ...over,
});
const wallet = (outputs: IncomingTx[], over: Partial<ChainClient> = {}): ChainClient => ({
  source: "zecd",
  status: async () => ({ network: "test", source: "zecd", tipHeight: HEIGHT + 5, ready: true }),
  newAddress: async () => ADDRESS,
  listIncoming: async () => outputs,
  getIncoming: async () => outputs[0] ?? null,
  ...over,
});

function capture(fetchImpl: typeof fetch = explorer({}).fetchImpl) {
  const lines: string[] = [];
  const push = (text: string) => void lines.push(text);
  return { io: { out: push, err: push, fetch: fetchImpl }, text: () => lines.join("\n") };
}

describe("buildEvidence", () => {
  it("states what the store holds and never the address, output or request hash", () => {
    const { evidence, skipped } = buildEvidence([call()], [], 5000);
    expect(skipped).toEqual([]);
    expect(evidence).toEqual({
      generatedAt: 5000,
      entries: [{
        kind: "call", network: "test", txid: TXID, height: HEIGHT, amountZat: 120_000, memo: `z402:${ID}`, callId: ID,
        overpayOrderId: "order-1", seenAfterSeconds: 12, fundedByCallIds: [], at: 1020,
      }],
    });
    expect(JSON.stringify(evidence)).not.toMatch(/utest1|secret model output|aaaa/);
  });

  it.each([
    ["the fixture order", sampleOrder.data.id, "answered by Overpay fixture data, not by a real order"],
    ["no order", undefined, "no Overpay order answered it, and an entry names one"],
  ])("refuses a call answered by %s", (_, overpayOrderId, reason) => {
    const result = { model: "m", costCents: 0.1, output: "", overpayOrderId };
    const { evidence, skipped } = buildEvidence([call(ID, { result })], [], 5000);
    expect(evidence.entries).toEqual([]);
    expect(skipped).toEqual([{ kind: "call", id: ID, reason }]);
  });

  it("skips unserved, unconfirmed and split payments with a reason", () => {
    const { evidence, skipped } = buildEvidence([
      call("unserved0001", { servedAt: null, result: null }),
      call("seenonly0001", {}, { status: "seen", confirmedAt: null, height: null }),
      call("twopaids0001", {}, { txids: [TXID, OTHER] }),
    ], [], 5000);
    expect(evidence.entries).toEqual([]);
    expect(skipped.map((s) => s.reason)).toEqual([
      "not served yet",
      'payment is "seen", not confirmed in a block',
      "paid by 2 transactions, an entry describes exactly one",
    ]);
  });

  it("exports the mainnet sale with the top-up it funded", () => {
    const sale = call(MAIN_ID, { network: "main" });
    const { evidence } = buildEvidence([sale], [{ ...topup, height: 3_000_000 }], 5000);
    expect(evidence.entries.map((e) => [e.kind, e.network, e.callId, e.memo, e.fundedByCallIds])).toEqual([
      ["call", "main", MAIN_ID, `z402:${MAIN_ID}`, []],
      ["topup", "main", null, null, [MAIN_ID]],
    ]);
  });

  it("leaves out a top-up that is not mined or names a call that is not exported", () => {
    const { evidence, skipped } = buildEvidence([call()], [{ ...topup, height: null }, { ...topup, height: 3 }], 5000);
    expect(evidence.entries).toHaveLength(1);
    expect(skipped.map((s) => s.reason)).toEqual(["not mined", `funded by call ${MAIN_ID}, which is not an exported mainnet call`]);
  });
});

describe("EvidenceSchema", () => {
  it.each([
    ["an unplanned field", [{ ...entry(), address: ADDRESS }]],
    ["a foreign memo", [entry({ memo: "hello" })]],
    ["a call without an Overpay order", [entry({ overpayOrderId: null })]],
    ["a height of -1", [entry({ height: -1 })]],
    ["the same payment twice", [entry(), entry()]],
    ["two calls without a memo in one transaction", [entry({ memo: null }), entry({ callId: "invented0001", memo: null })]],
    ["a call without a memo next to one with it", [entry(), entry({ callId: "invented0001", memo: null })]],
    ["the same in the other order", [entry({ callId: "invented0001", memo: null }), entry()]],
  ])("refuses %s", (_, entries) => {
    expect(EvidenceSchema.safeParse({ generatedAt: 1, entries }).success).toBe(false);
  });

  it("rejects one transaction as a call and a top-up, in any order, and one call with two transactions", () => {
    const asTopup = entry({ kind: "topup", callId: null, memo: null, overpayOrderId: null, seenAfterSeconds: null });
    const reason = (entries: EvidenceEntry[]) => EvidenceSchema.safeParse({ generatedAt: 1, entries }).error?.issues[0].message;
    expect(reason([entry(), asTopup])).toMatch(/as a call and as a top-up/);
    expect(reason([asTopup, entry()])).toMatch(/as a call and as a top-up/);
    expect(reason([entry(), entry({ txid: OTHER })])).toBe("one call is listed twice");
    expect(reason([entry(), { ...asTopup, txid: OTHER }])).toBeUndefined();
  });

  it("accepts one transaction that pays two calls, each with its own memo", () => {
    const entries = [entry(), entry({ callId: "testcall0002", memo: "z402:testcall0002" })];
    expect(EvidenceSchema.safeParse({ generatedAt: 1, entries }).success).toBe(true);
  });
});

describe("checkMined", () => {
  const check = (answers: Record<string, Answer>, over: Partial<EvidenceEntry> = {}) =>
    checkMined(entry(over), explorer(answers).fetchImpl);

  it("passes a transaction mined at the stated height", async () => {
    expect(await check({ [TXID]: mined() })).toEqual({
      status: "pass", shielded: true,
      detail: "mined at this height, confirmations 5, fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions",
    });
  });

  it.each<[string, object, RegExp]>([
    ["a transparent input", { inputCount: 1 }, /NOT fully shielded: 1 transparent inputs, 0 transparent outputs/],
    ["a transparent output", { outputCount: 2 }, /NOT fully shielded: 0 transparent inputs, 2 transparent outputs/],
    ["no shielded action", { ironwoodActions: 0 }, /NOT fully shielded: .* 0 shielded actions/],
    ["two shielded pools", { orchardActions: 2 }, /NOT fully shielded: .* 4 shielded actions, and it uses two shielded pools/],
    ["newly mined coins", { isCoinbase: true }, /not shown to be fully shielded/],
    ["no word on coinbase", { isCoinbase: null }, /not shown to be fully shielded/],
    ["a sprout part", { hasSprout: true }, /not shown to be fully shielded/],
    ["no counts from the explorer", { inputCount: undefined }, /not shown to be fully shielded/],
  ])("passes the height but never calls it shielded with %s", async (_, data, detail) => {
    const result = await check({ [TXID]: mined(data) });
    expect(result).toMatchObject({ status: "pass", shielded: false });
    expect(result.detail).toMatch(detail);
  });

  it("asks each network's own explorer", async () => {
    const { fetchImpl, urls } = explorer({ [TXID]: mined({}, "mainnet") });
    expect((await checkMined(entry({ network: "main" }), fetchImpl)).status).toBe("pass");
    expect((await checkMined(entry(), fetchImpl)).status).toBe("unchecked");
    expect(urls.map((url) => new URL(url).host)).toEqual(["api.zecblock.com", "api.testnet.zecblock.com"]);
  });

  const timeout = Object.assign(new Error("late"), { name: "TimeoutError" });
  const pending = { body: { data: { inMempool: true }, meta: { network: "testnet" } } };
  it.each<[string, Record<string, Answer>, string, RegExp]>([
    ["wrong height", { [TXID]: mined({ blockHeight: "4000001" }) }, "fail", /height 4000001, the evidence says 4000000/],
    ["unknown txid", {}, "fail", /no such transaction in a testnet block/],
    ["mempool", { "/mempool/": pending }, "fail", /still in the mempool/],
    ["reorged out", { [TXID]: mined({ isCanonical: false }) }, "fail", /reorganised out/],
    ["height -1", { [TXID]: mined({ blockHeight: "-1" }) }, "fail", /not mined/],
    ["height null", { [TXID]: mined({ blockHeight: null, confirmations: null }) }, "fail", /not mined/],
    ["no confirmations", { [TXID]: mined({ confirmations: 0 }) }, "fail", /not mined/],
    ["another txid", { [TXID]: mined({ txid: OTHER }) }, "unchecked", /different transaction/],
    ["unknown status", { [TXID]: mined({ status: "odd" }) }, "unchecked", /does not call it confirmed/],
    ["endpoint down", { [TXID]: new TypeError("fetch failed") }, "unchecked", /not reachable/],
    ["timeout", { [TXID]: timeout }, "unchecked", /did not answer in 15 s/],
    ["rate limit", { [TXID]: { status: 429, body: {} } }, "unchecked", /rate limiting/],
    ["server error", { [TXID]: { status: 502, body: "bad gateway" } }, "unchecked", /HTTP 502/],
    ["route gone", { [TXID]: { status: 404, body: { status: 404, detail: "No route" } } }, "unchecked", /no longer answers/],
    ["not JSON", { [TXID]: { body: "<html>" } }, "unchecked", /cannot read/],
    ["missing fields", { [TXID]: { body: { data: { txid: TXID } } } }, "unchecked", /cannot read/],
  ])("does not pass on %s", async (_, answers, status, detail) => {
    const result = await check(answers);
    expect(result.status).toBe(status);
    expect(result.detail).toMatch(detail);
  });
});

describe("checkDecrypted", () => {
  it("passes when amount and memo match", async () => {
    expect((await checkDecrypted(entry(), wallet([output()]))).status).toBe("pass");
  });

  it("adds up outputs to the call's address and ignores the others, in any order", async () => {
    const outputs = [
      output({ address: "utest1other", amountZat: 7, memo: null }),
      output({ amountZat: 20_000, memo: null }),
      output({ amountZat: 100_000 }),
      output({ txid: OTHER, amountZat: 9 }),
    ];
    expect((await checkDecrypted(entry(), wallet(outputs))).status).toBe("pass");
  });

  it("gives neither call the sum when one address got the memos of two", async () => {
    const outputs = [output({ amountZat: 60_000 }), output({ amountZat: 60_000, memo: "z402:testcall0002" })];
    expect((await checkDecrypted(entry(), wallet(outputs))).status).toBe("fail");
  });

  describe("when the evidence says no memo", () => {
    const check = (...outputs: IncomingTx[]) => checkDecrypted(entry({ memo: null }), wallet(outputs));

    it.each([[null], [""]])("matches a payment with memo %j by amount only and says so", async (memo) => {
      expect(await check(output({ memo }))).toEqual({
        status: "partial",
        detail: `amount 120000 zat matches, no memo on chain, its link to call ${ID} was NOT checked`,
      });
    });

    it("finds the payment by its amount when the transaction pays two addresses", async () => {
      const other = output({ address: "utest1other", amountZat: 7, memo: null });
      expect((await check(other, output({ memo: null }))).status).toBe("partial");
      expect((await check(other)).detail).toMatch(/paid 7 zat/);
    });

    it.each([["our memo", `z402:${ID}`], ["another memo", "hello"]])("fails when the chain has %s", async (_, memo) => {
      const parts = [output({ amountZat: 20_000, memo: null }), output({ amountZat: 100_000, memo })];
      expect(await check(...parts)).toEqual({ status: "fail", detail: "the payment carries a memo, the evidence says none" });
    });
  });

  const down = async () => { throw new ChainUnavailableError("down"); };
  const syncing = async () => ({ network: "test" as const, source: "zecd" as const, tipHeight: 1, ready: false });
  it.each<[string, ChainClient, string, RegExp]>([
    ["amount mismatch", wallet([output({ amountZat: 1 })]), "fail", /paid 1 zat, the evidence says 120000 zat/],
    ["memo mismatch", wallet([output({ memo: "z402:someoneelse1" })]), "fail", /no output carries the memo/],
    ["missing memo", wallet([output({ memo: null })]), "fail", /no output carries the memo/],
    ["unmined", wallet([output({ height: null, confirmations: 0 })]), "fail", /unmined/],
    ["another height", wallet([output({ height: 7 })]), "fail", /at height 7/],
    ["not our payment", wallet([]), "fail", /sees no payment/],
    ["wallet down", wallet([], { listIncoming: down }), "unchecked", /cannot be read/],
    ["wallet syncing", wallet([], { status: syncing }), "unchecked", /syncing/],
    ["fixture data", wallet([output()], { source: "fixture" }), "unchecked", /fixture/],
  ])("does not pass on %s", async (_, chain, status, detail) => {
    const result = await checkDecrypted(entry(), chain);
    expect(result.status).toBe(status);
    expect(result.detail).toMatch(detail);
  });
});

describe("runAudit", () => {
  const mainEntry = entry({ network: "main", callId: MAIN_ID, memo: `z402:${MAIN_ID}` });
  const both = { generatedAt: 1, entries: [entry(), mainEntry] };
  const allMined = { "testnet.zecblock.com": mined(), "//api.zecblock.com": mined({}, "mainnet") };

  it("passes Level 1 and says amounts were not checked", async () => {
    const { io, text } = capture(explorer(allMined).fetchImpl);
    expect(await runAudit(both, null, io)).toBe(true);
    expect(text()).toContain("level 1: 2 of 2 entries are mined");
    expect(text()).toContain("level 1: 2 of 2 are fully shielded, in one pool with no transparent input or output");
    expect(text()).toContain("level 1 does not show the amount or that a transaction belongs to Zatoll");
    expect(text()).toContain("amounts, memos and recipients were NOT checked");
    expect(text()).not.toContain(ADDRESS);
  });

  it("counts only the fully shielded entries as shielded", async () => {
    const answers = { ...allMined, "//api.zecblock.com": mined({ inputCount: 1 }, "mainnet") };
    const { io, text } = capture(explorer(answers).fetchImpl);
    await runAudit(both, null, io);
    expect(text()).toContain("level 1: 1 of 2 are fully shielded");
  });

  it("fails when one entry could not be checked", async () => {
    const { io, text } = capture(explorer({ "testnet.zecblock.com": mined() }).fetchImpl);
    expect(await runAudit(both, null, io)).toBe(false);
    expect(text()).toContain("result: NOT passed");
  });

  it("shows a mainnet entry as not decrypted, never as a Level 2 pass", async () => {
    const { io, text } = capture(explorer(allMined).fetchImpl);
    expect(await runAudit(both, wallet([output()]), io)).toBe(true);
    expect(text()).toContain("level 2: not decrypted here");
    expect(text()).toContain("level 2: 1 of 1 testnet calls");
    expect(text()).toContain("1 not decrypted here, so their amounts and memos were NOT checked");
  });

  const noMemo = entry({ txid: OTHER, callId: "testcall0002", memo: null });
  const twoMined = { [TXID]: mined(), [OTHER]: mined({ txid: OTHER }) };
  const otherOutput = (over: Partial<IncomingTx> = {}) => output({ txid: OTHER, address: "utest1other", memo: null, ...over });

  it("counts a call without a memo apart from the full matches", async () => {
    const { io, text } = capture(explorer(twoMined).fetchImpl);
    expect(await runAudit({ generatedAt: 1, entries: [entry(), noMemo] }, wallet([output(), otherOutput()]), io)).toBe(true);
    expect(text()).toContain("level 2: 1 of 2 testnet calls have the stated amount and memo");
    expect(text()).toContain("level 2: amount only, amount 120000 zat matches");
    expect(text()).toContain("level 2: 1 matched by amount only, with no memo on chain, so the link to the callId was NOT checked");
  });

  it.each([["amount", { amountZat: 5 }], ["memo", { memo: "hello" }]])("fails a call without a memo on a wrong %s", async (_, over) => {
    const { io } = capture(explorer(twoMined).fetchImpl);
    expect(await runAudit({ generatedAt: 1, entries: [entry(), noMemo] }, wallet([output(), otherOutput(over)]), io)).toBe(false);
  });

  it("does not pass --decrypt when every call matched by amount only", async () => {
    const { io, text } = capture(explorer(twoMined).fetchImpl);
    expect(await runAudit({ generatedAt: 1, entries: [noMemo] }, wallet([otherOutput()]), io)).toBe(false);
    expect(text()).toContain("level 2: 0 of 1 testnet calls");
  });

  it("does not pass --decrypt when nothing was decrypted", async () => {
    const { io } = capture(explorer(allMined).fetchImpl);
    expect(await runAudit({ generatedAt: 1, entries: [mainEntry] }, wallet([output()]), io)).toBe(false);
  });
});

describe("command line", () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "z402-audit-"));
    await mkdir(path.join(root, "web/.data"), { recursive: true });
    await mkdir(path.join(root, "docs"));
    vi.spyOn(process, "cwd").mockReturnValue(path.join(root, "web"));
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
    await rm(root, { recursive: true, force: true });
  });
  const save = (calls: Call[], topups: Topup[] = []) =>
    writeFile(path.join(root, "web/.data/z402.json"), JSON.stringify({ calls, topups }));
  const evidenceFile = () => path.join(root, "docs/evidence.json");
  /** env is cached per module load, so the live mode needs a fresh copy */
  async function liveCli(transactions: object[] | "down" = [], network: "test" | "main" = "test") {
    vi.stubGlobal("fetch", async (url: string) => {
      if (transactions === "down") throw new TypeError("fetch failed");
      const synced = { ready: true, chain_tip: HEIGHT + 5 };
      const ready = { ready: true, wallets: { [network === "test" ? "watch" : "treasury_watch"]: synced } };
      return Response.json(url.endsWith("/readyz") ? ready : { result: transactions, error: null });
    });
    vi.stubEnv("CHAIN_SOURCE", "zecd");
    vi.stubEnv("ZCASH_NETWORK", network);
    const prefix = network === "test" ? "ZECD_RPC" : "ZECD_MAIN_WATCH_RPC";
    vi.stubEnv(`${prefix}_USER`, "test");
    vi.stubEnv(`${prefix}_PASSWORD`, "test");
    vi.resetModules();
    return (await import("@/features/audit")).evidenceCli;
  }

  it.each([
    ["missing", null, /cannot read/],
    ["empty", "", /empty or not valid JSON/],
    ["malformed", '{"generatedAt":1}', /not valid evidence at entries/],
    ["without entries", '{"generatedAt":1,"entries":[]}', /no entries/],
  ])("audit stops on a %s file", async (_, content, message) => {
    if (content !== null) await writeFile(path.join(root, "e.json"), content);
    await expect(auditCli(["--file", "../e.json"], capture().io)).rejects.toThrow(message);
  });

  it("audit rejects an invented call that shares an output with a real one", async () => {
    const entries = [entry({ memo: null }), entry({ callId: "invented0001", memo: null })];
    await writeFile(path.join(root, "e.json"), JSON.stringify({ generatedAt: 1, entries }));
    await expect(auditCli(["--decrypt", "--file", "../e.json"], capture().io)).rejects.toThrow(
      /two calls share a transaction and one has no memo, so one payment could count twice; nothing was checked/,
    );
  });

  it("evidence refuses fixture mode, a missing list and a bad id", async () => {
    await expect(evidenceCli(["--calls", ID], capture().io)).rejects.toThrow(/never evidence/);
    await expect(evidenceCli([], capture().io)).rejects.toThrow(/usage/);
    await expect(evidenceCli(["--calls", "NOPE"], capture().io)).rejects.toThrow(/not a call id/);
  });

  const now = Math.floor(Date.now() / 1000);
  /** Served at zero confirmations a moment ago: the store does not know its height yet. */
  const justServed = (id = ID, over: Partial<Call> = {}) =>
    call(id, { createdAt: now - 60, expiresAt: now + 840, servedAt: now - 30, ...over },
      { status: "seen", seenAt: now - 40, confirmedAt: null, height: null });
  const paid = {
    txid: TXID, category: "receive", address: ADDRESS, pool: "orchard", amount: 0.0012, confirmations: 2,
    blockheight: HEIGHT, memoStr: `z402:${ID}`, time: now - 40,
  };
  const paidMain = { ...paid, memoStr: `z402:${MAIN_ID}` };
  const written = async () => EvidenceSchema.parse(JSON.parse(await readFile(evidenceFile(), "utf8"))).entries;
  const saveEvidence = async (entries: EvidenceEntry[]) => {
    await mkdir(path.dirname(evidenceFile()), { recursive: true });
    await writeFile(evidenceFile(), JSON.stringify({ generatedAt: 1, entries }));
  };

  it("evidence adds each network in its own run and keeps the other, rechecked on the explorer", async () => {
    const answers = { "testnet.zecblock.com": mined(), [OTHER]: mined({ txid: OTHER, blockHeight: 3_000_000 }, "mainnet") };
    const { io, text } = capture(explorer(answers).fetchImpl);
    await save([call(), call("stranger0001"), call(MAIN_ID, { network: "main" })], [topup]);
    expect(await (await liveCli([paid]))(["--calls", ID], io)).toBe(0);
    expect((await written()).map((e) => e.callId)).toEqual([ID]);
    expect(await (await liveCli([paidMain], "main"))(["--calls", MAIN_ID], io)).toBe(0);
    expect((await written()).map((e) => [e.kind, e.network, e.callId, e.height])).toEqual([
      ["call", "test", ID, HEIGHT], ["call", "main", MAIN_ID, HEIGHT], ["topup", "main", null, 3_000_000],
    ]);
    expect(text()).toContain("other network: 1 kept from the old file, only their height was checked again");
  });

  it.each([
    ["is no longer mined", {}, /cannot keep the entry 1{64} .*no such transaction.*; nothing was written/],
    ["cannot be checked", { [TXID]: new TypeError("fetch failed") }, /not reachable; nothing was written/],
  ])("evidence changes nothing when a kept entry %s", async (_, answers: Record<string, Answer>, message) => {
    const old = [entry({ network: "main", callId: MAIN_ID, memo: `z402:${MAIN_ID}` })];
    await saveEvidence(old);
    await save([call()]);
    const { io } = capture(explorer(answers).fetchImpl);
    await expect((await liveCli([paid]))(["--calls", ID], io)).rejects.toThrow(message);
    expect(await written()).toEqual(old);
  });

  it("evidence states no memo, with a note, when the payer's wallet sent none", async () => {
    await save([call()]);
    const { io, text } = capture();
    expect(await (await liveCli([{ ...paid, memoStr: "" }]))(["--calls", ID], io)).toBe(0);
    expect(await written()).toEqual([entry({ memo: null })]);
    expect(text()).toContain(`note: call ${ID} was paid with no memo on chain, its entry says memo null`);
  });

  it("evidence refuses two calls paid without a memo by one transaction, with a plain reason", async () => {
    await save([call(), call("testcall0002", { address: "utest1other" })]);
    const noMemos = [{ ...paid, memoStr: "" }, { ...paid, memoStr: "", address: "utest1other" }];
    await expect((await liveCli(noMemos))(["--calls", `${ID},testcall0002`], capture().io)).rejects.toThrow(
      /^the export is not valid evidence at entries.1: two calls share a transaction.*; nothing was written$/,
    );
    await expect(readFile(evidenceFile())).rejects.toThrow();
  });

  it("evidence states our memo when one of two outputs to the address carries it", async () => {
    await save([call()]);
    const { io, text } = capture();
    const outputs = [{ ...paid, memoStr: "", amount: 0.0002 }, { ...paid, amount: 0.001 }];
    expect(await (await liveCli(outputs))(["--calls", ID], io)).toBe(0);
    expect(await written()).toEqual([entry()]);
    expect(text()).not.toContain("note:");
  });

  // call() was confirmed and served long ago, so refreshCall answers from the store alone
  it.each<[string, object[] | "down", RegExp]>([
    ["zecd is unreachable", "down", /wallet cannot be read: zecd is not reachable/],
    ["the txid is missing", [{ ...paid, txid: OTHER }], /sees no payment/],
    ["the txid pays another address", [{ ...paid, address: "utest1other" }], /sees no payment/],
    ["the height differs", [{ ...paid, blockheight: 7 }], /at height 7, the evidence says 4000000/],
    ["it is not mined", [{ ...paid, confirmations: 0 }], /unmined/],
    ["the amount differs", [{ ...paid, amount: 0.001 }], /paid 100000 zat, the evidence says 120000 zat/],
    ["the memo differs", [{ ...paid, memoStr: "z402:someoneelse1" }], /carries a different memo/],
    ["one of two outputs has another memo", [{ ...paid, memoStr: "hi", amount: 0.0002 }, { ...paid, memoStr: "", amount: 0.001 }], /carries a different memo/],
    ["the amount differs and there is no memo", [{ ...paid, memoStr: "", amount: 0.001 }], /paid 100000 zat/],
  ])("evidence does not trust a stored confirmed call when %s", async (_, transactions, message) => {
    await save([call()]);
    await saveEvidence([entry({ amountZat: 1 })]);
    const { io, text } = capture();
    expect(await (await liveCli(transactions))(["--calls", ID], io)).toBe(1);
    expect(text()).toMatch(message);
    expect(text()).toContain("nothing was written");
    expect((await written())[0].amountZat).toBe(1);
  });

  it("evidence reads the chain first, so a call served at zero confirmations gets its height", async () => {
    await save([justServed()]);
    expect(await (await liveCli([paid]))(["--calls", ID], capture().io)).toBe(0);
    expect(await written()).toMatchObject([{ callId: ID, height: HEIGHT, amountZat: 120_000, seenAfterSeconds: 20 }]);
  });

  it("evidence stops and keeps the old file when the chain is unavailable", async () => {
    await save([call(), justServed("seenonly0001")]);
    await writeFile(evidenceFile(), "old evidence");
    const { io, text } = capture();
    expect(await (await liveCli("down"))(["--calls", `${ID},seenonly0001`], io)).toBe(1);
    expect(text()).toContain(`call ${ID}: the wallet cannot be read: zecd is not reachable`);
    expect(text()).toContain("nothing was written: every call in --calls must be proven");
    expect(await readFile(evidenceFile(), "utf8")).toBe("old evidence");
  });

  it("evidence stops when an unserved call cannot be refreshed", async () => {
    await save([justServed("unserved0001", { servedAt: null, result: null })]);
    await expect((await liveCli("down"))(["--calls", "unserved0001"], capture().io)).rejects.toThrow(
      "could not refresh call unserved0001 from the chain: zecd is not reachable; nothing was written",
    );
  });

  it("evidence writes nothing when a named call is unknown or not confirmed", async () => {
    await save([call(), justServed("seenonly0001"), justServed(MAIN_ID, { network: "main" })]);
    const { io, text } = capture();
    const unmined = { ...paid, confirmations: 0, blockheight: undefined };
    expect(await (await liveCli([unmined]))(["--calls", `${ID},seenonly0001,${MAIN_ID},unknown00001`], io)).toBe(1);
    expect(text()).toMatch(/unknown00001: not in the call store/);
    expect(text()).toMatch(/seenonly0001: payment is "seen"/);
    expect(text()).toMatch(/maincall0001: on the other network, export it in its own run with ZCASH_NETWORK=main/);
    await expect(readFile(evidenceFile())).rejects.toThrow();
  });

  it("evidence stops before reading anything when there is no docs folder, and --file works there", async () => {
    await save([call()]);
    await rm(path.join(root, "docs"), { recursive: true });
    const { io, text } = capture();
    await expect((await liveCli("down"))(["--calls", ID], io)).rejects.toThrow(/there is no folder .*docs.*--file evidence.json; nothing was written/);
    expect(await (await liveCli([paid]))(["--calls", ID, "--file", "evidence.json"], io)).toBe(0);
    const saved = JSON.parse(await readFile(path.join(root, "web/evidence.json"), "utf8"));
    expect(saved.entries).toEqual([entry()]);
    expect(text()).toContain("no entries found in the old file, so this file holds one network only");
    expect(text()).toMatch(/next: npm run audit:payments -- --file .*web\/evidence.json/);
    await expect(readFile(evidenceFile())).rejects.toThrow();
  });

  it("evidence writes nothing when the sale itself was recorded as the top-up", async () => {
    await save([call(MAIN_ID, { network: "main" })], [{ ...topup, txid: TXID }]);
    const { io } = capture(explorer({ [TXID]: mined({}, "mainnet") }).fetchImpl);
    await expect((await liveCli([paidMain], "main"))(["--calls", MAIN_ID], io)).rejects.toThrow(/as a call and as a top-up.*nothing was written/);
    await expect(readFile(evidenceFile())).rejects.toThrow();
  });

  it("evidence stops when the explorer cannot give the top-up height", async () => {
    await save([call(MAIN_ID, { network: "main" })], [topup]);
    const { io } = capture(explorer({ [OTHER]: new TypeError("fetch failed") }).fetchImpl);
    await expect((await liveCli([paidMain], "main"))(["--calls", MAIN_ID], io)).rejects.toThrow(/not reachable; nothing was written/);
  });
});

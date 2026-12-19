import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixtureAddress from "../../fixtures/overpay/allowance-address.json";
import { planTopup, topupFeeZat, type PlanInput } from "@/features/topup/plan";

const NOW = 1_797_692_700;
const low: PlanInput = { balanceCents: 5, thresholdCents: 200, amountCents: 100, usdPerZec: 666.27, rateAt: NOW, now: NOW };

describe("planTopup", () => {
  it("skips at and over the threshold, even without a rate", () => {
    for (const balanceCents of [200, 4980]) {
      const plan = planTopup({ ...low, balanceCents, usdPerZec: null, rateAt: null });
      expect(plan).toMatchObject({ action: "skip", reason: expect.stringContaining("threshold of 200") });
    }
    expect(planTopup({ ...low, balanceCents: 199.99 }).action).toBe("send");
  });

  it.each([
    [100, 666.27, 150_090],
    [100, 500, 200_000],
    [101, 333.333333, 303_001],
    [250, 2999.99, 83_334],
  ])("turns %i cents at %d USD into %i zatoshi, rounded up", (amountCents, usdPerZec, amountZat) => {
    expect(planTopup({ ...low, amountCents, usdPerZec })).toEqual({ action: "send", amountZat, amountCents });
    expect(Number.isSafeInteger(amountZat)).toBe(true);
    expect((amountZat * usdPerZec) / 1e6).toBeGreaterThanOrEqual(amountCents - 1e-6);
  });

  it.each([
    ["no rate", { usdPerZec: null, rateAt: null }, "missing"],
    ["a rate older than 10 minutes", { rateAt: NOW - 601 }, "10 minutes old"],
    ["a rate from the future", { rateAt: NOW + 120 }, "future"],
    ["a rate time that is not a number", { rateAt: Number.NaN }, "future"],
    ["a zero rate", { usdPerZec: 0 }, "looks wrong"],
    ["a negative rate", { usdPerZec: -600 }, "looks wrong"],
    ["a NaN rate", { usdPerZec: Number.NaN }, "looks wrong"],
    ["an infinite rate", { usdPerZec: Infinity }, "looks wrong"],
    ["a rate that is far too low", { usdPerZec: 6.66 }, "looks wrong"],
    ["99 cents", { amountCents: 99 }, "at least 100"],
    ["fractional cents", { amountCents: 100.5 }, "whole number"],
    ["unsafe cents", { amountCents: 2 ** 53 }, "whole number"],
    ["a balance that is not a number", { balanceCents: Number.NaN }, "not a number"],
    ["a negative balance", { balanceCents: -1 }, "not a number"],
    ["earnings with a fraction of a zatoshi", { earnedZat: 290_000.5 }, "integer"],
    ["unsafe earnings", { earnedZat: 2 ** 53 }, "integer"],
    ["earnings worth under 100 cents", { earnedZat: 150_000 }, "worth 99 cents"],
  ])("refuses %s", (_name, over, message) => {
    expect(() => planTopup({ ...low, ...over })).toThrow(message);
  });

  it("accepts a rate of exactly 10 minutes", () => {
    expect(planTopup({ ...low, rateAt: NOW - 600 }).action).toBe("send");
  });

  it("sends exactly the earnings of named calls and rounds their cents down", () => {
    expect(planTopup({ ...low, earnedZat: 290_000 })).toEqual({ action: "send", amountZat: 290_000, amountCents: 193 });
  });

  it("charges 5000 zatoshi per note, for at least two", () => {
    expect([1, 2, 3, 5].map(topupFeeZat)).toEqual([10_000, 10_000, 15_000, 25_000]);
  });
});

const TXID = "ab".repeat(32);
const PAYEE = "u1" + "q".repeat(104);
const CALL = "maincall0001";
const CALL_ADDRESS = "u1" + "c".repeat(104);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

type World = {
  balance?: number;
  payee?: string;
  rate?: () => Response;
  /** confirmations of the sale payment, in both wallets */
  depth?: number;
  paidZat?: number;
  treasuryAddress?: string;
  /** runs when the treasury notes are read, right before the send */
  onNotes?: () => Promise<void>;
  send?: () => Response | Promise<Response>;
  operation?: () => object;
  vars?: Record<string, string>;
};

describe("topupCli", () => {
  let dir: string;
  const store = () => path.join(dir, ".data", "z402.json");
  const pending = () => path.join(dir, ".data", "topup-pending.json");

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "z402-topup-"));
    vi.spyOn(process, "cwd").mockReturnValue(dir);
    await mkdir(path.dirname(store()));
    await saveStore({});
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    await rm(dir, { recursive: true, force: true });
  });

  const unix = () => Math.floor(Date.now() / 1000);
  const topup = (at: number, fundedByCallIds: string[]) => ({ txid: "cd".repeat(32), network: "main", amountZat: 1, amountCents: 100, at, fundedByCallIds });

  async function saveStore(over: object, topups: object[] = []) {
    const payment = { status: "seen", paidZat: 300_000, txids: ["ef".repeat(32)], seenAt: unix(), confirmedAt: null, height: null, late: false };
    const call = {
      id: CALL, route: "summarize", network: "main", address: CALL_ADDRESS, amountZat: 300_000, memo: `z402:${CALL}`,
      requestHash: "a".repeat(64), minConfirmations: 0, createdAt: unix() - 900, expiresAt: unix(), payment,
      servedAt: unix() - 800, result: { model: "m", costCents: 0.1, output: "o" }, ...over,
    };
    await writeFile(store(), JSON.stringify({ calls: [call], topups }));
  }
  const savedTopups = async () => JSON.parse(await readFile(store(), "utf8")).topups;

  /** Runs the CLI against fake Overpay, CoinGecko and zecd servers; every request goes through here. */
  async function cli(args: string[], world: World = {}) {
    const { balance = 5, payee = PAYEE, depth = 10, paidZat = 300_000, treasuryAddress = PAYEE } = world;
    vi.resetModules();
    const vars = {
      OVERPAY_SOURCE: "live", OVERPAY_API_URL: "http://overpay.test", OVERPAY_API_KEY: "overpay-key",
      ZCASH_NETWORK: "main", CHAIN_SOURCE: "zecd", TOPUP_THRESHOLD_CENTS: "200", TOPUP_AMOUNT_CENTS: "100",
      ZECD_MAIN_RPC_URL: "http://treasury.test", ZECD_MAIN_RPC_USER: "u", ZECD_MAIN_RPC_PASSWORD: "treasury-pass",
      ZECD_MAIN_WATCH_RPC_URL: "http://watch.test", ZECD_MAIN_WATCH_RPC_USER: "u", ZECD_MAIN_WATCH_RPC_PASSWORD: "watch-pass",
      ZECD_MAIN_HEALTH_URL: "http://health.test", ...world.vars,
    };
    for (const [name, value] of Object.entries(vars)) vi.stubEnv(name, value);

    const sends: unknown[][] = [];
    const hosts = new Set<string>();
    const sale = { txid: "ef".repeat(32), amount: paidZat / 1e8, confirmations: depth };
    const entry = { ...sale, category: "receive", address: CALL_ADDRESS, pool: "ironwood", blockheight: 3_000_000, time: unix() - 850 };
    const ok = (result: unknown) => json({ result, error: null });
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      hosts.add(url.hostname);
      if (url.hostname === "api.coingecko.com") {
        return world.rate?.() ?? json({ zcash: { usd: 666.27, last_updated_at: unix() } });
      }
      if (url.pathname === "/merchant_credits") return json({ data: [{ holder_type: "organization", core: true, balance_cents: balance }] });
      if (url.pathname.endsWith("allowance_address")) return json({ data: { coin: "zcash", address: payee, required_confirmations: 3 } });
      if (url.hostname === "health.test") return json({ ready: true, wallets: { treasury_watch: { ready: true, chain_tip: 3_000_010 } } });
      const { method, params } = JSON.parse(String(init?.body));
      if (method === "listtransactions") return ok(paidZat ? [entry] : []);
      if (url.hostname !== "treasury.test") throw new Error(`the watch wallet got ${method}`);
      if (method === "getnewaddress") return ok(treasuryAddress);
      if (method === "z_getaddressforaccount") return ok({ address: treasuryAddress });
      if (method === "validateaddress") return ok({ isvalid: true, receiver_types: ["orchard"] });
      if (method === "listunspent") await world.onNotes?.();
      if (method === "listunspent") return ok(paidZat ? [{ ...sale, pool: "ironwood" }] : []);
      if (method === "z_sendmany") {
        sends.push(params);
        return world.send ? world.send() : ok("opid-1");
      }
      return ok([{ id: "opid-1", ...(world.operation?.() ?? { status: "success", result: { txid: TXID } }) }]);
    });

    const { topupCli } = await import("@/features/topup");
    const lines: string[] = [];
    const print = (line: string) => void lines.push(line);
    const code = await topupCli(args, { out: print, err: print });
    const text = lines.join("\n");
    expect(text).not.toMatch(/treasury-pass|watch-pass|overpay-key/);
    return { code, text, lines, sends, hosts };
  }

  it("sends what the named call earned minus the fee, once, and records it", async () => {
    const t = await cli(["--from-calls", CALL, "--send"]);
    expect(t.code).toBe(0);
    expect(t.sends).toHaveLength(1);
    expect(t.sends[0][1]).toEqual([{ address: PAYEE, amount: "0.0029", memo: Buffer.from("z402:topup").toString("hex") }]);
    expect(t.text).toContain(`explorer: https://zecblock.com/tx/${TXID}`);
    expect(t.text).toContain("credits after 3 confirmations");
    expect(await savedTopups()).toMatchObject([{ txid: TXID, network: "main", amountZat: 290_000, amountCents: 193, fundedByCallIds: [CALL] }]);
    expect(existsSync(pending())).toBe(false);

    const again = await cli(["--from-calls", CALL, "--send"]);
    expect(again).toMatchObject({ code: 1, sends: [] });
    expect(again.text).toContain("less than 30 minutes ago");
  });

  it("sends TOPUP_AMOUNT_CENTS without --from-calls", async () => {
    const t = await cli(["--manual", "--send"], { vars: { ZCASH_NETWORK: "test", CHAIN_SOURCE: "fixture" } });
    expect(t.code).toBe(0);
    expect(t.sends[0][1]).toMatchObject([{ address: PAYEE, amount: "0.0015009" }]);
    expect(t.text).toContain("manual top-up, not tied to a call");
  });

  it.each([
    [["--from-calls", CALL], "stopped before sending, add --send after -- to pay"],
    [[], "stopped before sending, add --send after -- to pay"],
    [["--from-calls", CALL, "--dry-run"], "stopped before sending, this is a dry run"],
  ])("never reaches the treasury with the arguments %j", async (args, last) => {
    const t = await cli(args);
    expect(t).toMatchObject({ code: 0, sends: [] });
    expect(t.lines.at(-1)).toBe(last);
    expect(t.hosts.has("treasury.test")).toBe(false);
    expect(existsSync(pending())).toBe(false);
  });

  it.each([[[]], [["--manual", "--send"]]])("never pays with the fixture Overpay client and the arguments %j", async (args) => {
    const t = await cli(args, { vars: { OVERPAY_SOURCE: "fixture", TOPUP_THRESHOLD_CENTS: "5000" } });
    expect(t).toMatchObject({ code: 0, sends: [] });
    for (const line of t.lines) expect(line).toMatch(/^fixture Overpay data, nothing is sent: /);
    expect([...t.hosts]).toEqual(["api.coingecko.com"]);
  });

  it("does nothing over the threshold", async () => {
    const t = await cli(["--from-calls", CALL, "--send"], { balance: 200 });
    expect(t).toMatchObject({ code: 0, sends: [] });
    expect(t.text).toContain("nothing to do");
    expect([...t.hosts]).toEqual(["overpay.test"]);
  });

  it.each([
    ["the sale has 9 confirmations", ["--from-calls", CALL]],
    ["the treasury notes are too new", ["--manual"]],
  ])("waits with exit code 0 when %s", async (_name, args) => {
    const t = await cli([...args, "--send"], { depth: 9 });
    expect(t).toMatchObject({ code: 0, sends: [] });
    expect(t.text).toContain("waiting for confirmations");
    expect(t.text).not.toContain("--split");
    expect(existsSync(pending())).toBe(false);
  });

  it.each<[string, World, string]>([
    ["a testnet allowance address", { payee: "utest1" + "q".repeat(100) }, "wrong-network"],
    ["a transparent allowance address", { payee: "t1" + "q".repeat(33) }, "not-unified"],
    ["no allowance address", { payee: "" }, "unexpected response"],
    ["the fixture address from a live client", { payee: fixtureAddress.data.address }, "address of our fixture"],
    ["a treasury on testnet", { treasuryAddress: "utest1" + "q".repeat(100) }, "not Orchard-only on main"],
    ["an empty treasury", { paidZat: 0 }, "too little shielded ZEC"],
    ["a treasury under the plan plus fee", { paidZat: 150_090 }, "too little shielded ZEC"],
    ["a rate that cannot be fetched", { rate: () => json({}, 429) }, "answered 429"],
    ["a rate without its time", { rate: () => json({ zcash: { usd: 666 } }) }, "unknown shape"],
    ["a stale rate", { rate: () => json({ zcash: { usd: 666, last_updated_at: unix() - 700 } }) }, "minutes old"],
  ])("stops before sending on %s", async (_name, world, message) => {
    const t = await cli(["--manual", "--send"], world);
    expect(t).toMatchObject({ code: 1, sends: [] });
    expect(t.text).toContain(message);
    expect(existsSync(pending())).toBe(false);
  });

  it.each<[string, object, World, string]>([
    ["an unknown call", { id: "othercall001" }, {}, "does not exist"],
    ["a testnet call", { network: "test" }, {}, "testnet call"],
    ["a call that was not served", { servedAt: null, result: null }, {}, "not served"],
    ["a call the chain does not show as paid", {}, { paidZat: 0 }, "the chain shows 0 of 0.003 ZEC"],
    ["a server in testnet mode", {}, { vars: { ZCASH_NETWORK: "test" } }, "ZCASH_NETWORK=main"],
    ["fixture chain data", {}, { vars: { CHAIN_SOURCE: "fixture" } }, "CHAIN_SOURCE=zecd"],
  ])("refuses --from-calls with %s", async (_name, call, world, message) => {
    await saveStore(call);
    const t = await cli(["--from-calls", CALL, "--send"], world);
    expect(t).toMatchObject({ code: 1, sends: [] });
    expect(t.text).toContain(message);
  });

  it("refuses a call that already paid for an older top-up", async () => {
    await saveStore({}, [topup(unix() - 86_400, [CALL])]);
    const t = await cli(["--from-calls", CALL, "--send"]);
    expect(t).toMatchObject({ code: 1, sends: [] });
    expect(t.text).toContain("already paid for the top-up");
  });

  it.each([["--from-calls", `${CALL},${CALL}`], ["--from-calls", ""], ["--dryrun"], [CALL], ["--record", "abc"], ["--record", TXID, "--dry-run"], ["--record", TXID, "--send"], ["--send", "--dry-run"], ["--send"], ["--manual", "--from-calls", CALL, "--send"]])(
    "refuses the arguments %s %s",
    async (...args) => {
      const t = await cli(args.filter((arg) => arg !== undefined));
      expect(t).toMatchObject({ code: 1, sends: [] });
      expect(t.text).toContain("usage: npm run topup -- ");
      expect(t.hosts.size).toBe(0);
    },
  );

  it.each<[string, World]>([
    ["the answer to the send was lost", { send: () => Promise.reject(new TypeError("fetch failed")) }],
    ["zecd succeeded without a txid", { operation: () => ({ status: "success" }) }],
    ["zecd reported a broadcast failure", { operation: () => ({ status: "failed", error: { code: -4, message: "timeout" } }) }],
  ])("blocks every rerun when %s", async (_name, world) => {
    const t = await cli(["--from-calls", CALL, "--send"], world);
    expect(t.code).toBe(1);
    expect(t.sends).toHaveLength(1);
    expect(t.text).toContain("may have been sent");
    expect(t.text).toContain("Look at the transactions of the treasury wallet first");
    for (const args of [["--from-calls", CALL, "--send"], ["--manual", "--send"]]) {
      const again = await cli(args);
      expect(again).toMatchObject({ code: 1, sends: [] });
      expect(again.text).toContain("no known result");
    }
    const recorded = await cli(["--record", TXID]);
    expect(recorded).toMatchObject({ code: 0, sends: [] });
    expect(await savedTopups()).toMatchObject([{ txid: TXID, amountZat: 290_000, fundedByCallIds: [CALL] }]);
    expect(existsSync(pending())).toBe(false);
  });

  it.each<[string, () => Promise<void>, string]>([
    ["is still sending", () => writeFile(pending(), "{}"), "another top-up is running"],
    ["paid in the meantime", () => saveStore({}, [topup(unix(), [CALL])]), "less than 30 minutes ago"],
  ])("does not send when a second run %s", async (_name, onNotes, message) => {
    const t = await cli(["--from-calls", CALL, "--send"], { onNotes });
    expect(t).toMatchObject({ code: 1, sends: [] });
    expect(t.text).toContain(message);
  });

  it("allows a rerun when zecd certainly sent nothing", async () => {
    const t = await cli(["--manual", "--send"], { operation: () => ({ status: "failed", error: { code: -6, message: "short" } }) });
    expect(t.code).toBe(1);
    expect(existsSync(pending())).toBe(false);
  });

  it("prints the txid and how to go on when the record cannot be saved", async () => {
    const good = await readFile(store(), "utf8");
    const breakStore = async () => {
      await writeFile(store(), "damaged");
      return json({ result: "opid-1", error: null });
    };
    const t = await cli(["--from-calls", CALL, "--send"], { send: breakStore });
    expect(t.code).toBe(1);
    expect(t.lines.findIndex((l) => l.startsWith("sent:") && l.includes(TXID))).toBeLessThan(t.lines.length - 1);
    expect(t.lines.at(-1)).toContain(`Do not pay again. Fix that, then run: npm run topup -- --record ${TXID}`);
    expect((await cli(["--from-calls", CALL, "--send"])).sends).toEqual([]);
    await writeFile(store(), good);
    expect((await cli(["--record", TXID])).code).toBe(0);
    expect(await savedTopups()).toHaveLength(1);
  });

  it("keeps the guard when the recorded txid belongs to an earlier top-up", async () => {
    await saveStore({}, [topup(unix() - 7200, [])]);
    await cli(["--from-calls", CALL, "--send"], { send: () => Promise.reject(new TypeError("fetch failed")) });
    expect(existsSync(pending())).toBe(true);
    const t = await cli(["--record", "cd".repeat(32)]);
    expect(t).toMatchObject({ code: 1, sends: [] });
    expect(t.text).toContain("belongs to an earlier top-up");
    expect(existsSync(pending())).toBe(true);
    expect((await cli(["--from-calls", CALL, "--send"])).sends).toEqual([]);
  });

  it("keeps the guard when the recorded txid is the sale itself, however old", async () => {
    await cli(["--from-calls", CALL, "--send"], { send: () => Promise.reject(new TypeError("fetch failed")) });
    const { calls: [sale] } = JSON.parse(await readFile(store(), "utf8"));
    const unpaid = { ...sale.payment, status: "requested", paidZat: 0, txids: [], seenAt: null };
    const newer = Array.from({ length: 250 }, (_, i) => ({
      ...sale, id: `newer${String(i).padStart(7, "0")}`, payment: unpaid, servedAt: null, result: null,
    }));
    await writeFile(store(), JSON.stringify({ calls: [sale, ...newer], topups: [] }));
    const t = await cli(["--record", "ef".repeat(32)]);
    expect(t).toMatchObject({ code: 1, sends: [] });
    expect(t.text).toContain("paid a call, it is not a top-up");
    expect(existsSync(pending())).toBe(true);
    expect(await savedTopups()).toEqual([]);
  });

  it("finishes the cleanup when this very top-up is already recorded", async () => {
    const saved = topup(unix() - 60, [CALL]);
    await saveStore({}, [saved]);
    const { txid, ...open } = saved;
    await writeFile(pending(), JSON.stringify(open));
    expect((await cli(["--record", txid])).code).toBe(0);
    expect(existsSync(pending())).toBe(false);
    expect(await savedTopups()).toHaveLength(1);
  });

  it.each([["--record", TXID], [`--record=${TXID}`]])("never labels a recorded payment as fixture data: %s", async (...args) => {
    const given = args.filter((arg) => arg !== undefined);
    expect((await cli(given, { vars: { OVERPAY_SOURCE: "fixture" } })).text).not.toContain("nothing is sent");
  });

  it("has nothing to record when no top-up is open", async () => {
    expect((await cli(["--record", TXID])).text).toContain("nothing to record");
  });
});

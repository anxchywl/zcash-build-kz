import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/inspect/route";
import { inspect } from "@/features/inspect";
import { challengeLimiter } from "@/features/paywall";
import { buildPaymentUri } from "@/lib/zcash";
import official from "../../fixtures/vectors/unified-address.json";

const TEST_UA = "utest1fixtureaddressaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const MAIN_UA = official.vectors[0].unified_addr;

describe("inspect", () => {
  it("reads a testnet unified address and says what it cannot tell", () => {
    const report = inspect(TEST_UA, "test");
    expect(report).toMatchObject({
      input: "address", network: "testnet", address: TEST_UA, addressKind: "unified", payment: null, accepted: true, refusal: null,
    });
    expect(report.receivers).toMatch(/^not listed/);
    expect(report.checked).toContain("not the address checksum");
  });

  it("tells mainnet from testnet", () => {
    expect(inspect(MAIN_UA, "main")).toMatchObject({ network: "mainnet", addressKind: "unified", accepted: true });
    expect(inspect(MAIN_UA, "test")).toMatchObject({ network: "mainnet", accepted: false, refusal: "the address is for the other network" });
  });

  it("reads amount, memo and label of a payment link, also one for the other network", () => {
    const req = { amountZat: 100_000, memo: "z402:abcdefghjkmn", label: "Әр сұрау" };
    const payment = { amountZat: 100_000, amountZec: "0.001", memo: req.memo, label: req.label, message: null };
    expect(inspect(buildPaymentUri({ address: TEST_UA, ...req }, "test"), "test")).toMatchObject({
      input: "payment link", address: TEST_UA, payment, accepted: true,
    });
    expect(inspect(buildPaymentUri({ address: MAIN_UA, ...req }, "main"), "test")).toMatchObject({ payment, accepted: false });
  });

  it("gives no amount for a link that names none", () => {
    expect(inspect(`zcash:${TEST_UA}`, "test").payment).toMatchObject({ amountZat: null, amountZec: null, memo: null });
  });

  it.each([
    ["a transparent address", "t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs", "transparent", /in public/],
    ["a Sapling address", "ztestsapling1" + "q".repeat(60), "sapling", /in public/],
    ["letters that are no address", "q".repeat(40), "unknown", /not a complete/],
    ["a cut address", "zcash:utest1abc?amount=1", "unified", /not a complete/],
    ["a link with no address", "zcash:?amount=1", "unknown", /not a complete/],
    ["several payments in one link", `zcash:${TEST_UA}?amount=1&address.1=${TEST_UA}`, "unified", /multi-payment/],
    ["the same parameter twice", `zcash:${TEST_UA}?amount=1&amount=2`, "unified", /duplicate parameter amount/],
    ["a bad memo", `zcash:${TEST_UA}?memo=a+b`, "unified", /base64url/],
    ["a bad amount", `zcash:${TEST_UA}?amount=1.123456789`, "unified", /./],
    ["a broken label", `zcash:${TEST_UA}?label=%E0%A4`, "unified", /percent encoding/],
  ])("refuses %s with a reason", (_name, text, addressKind, refusal) => {
    expect(inspect(text, "test")).toMatchObject({ addressKind, payment: null, accepted: false, refusal: expect.stringMatching(refusal) });
  });
});

describe("POST /api/inspect", () => {
  beforeEach(() => challengeLimiter.reset());
  const post = (text: unknown) => POST(new Request("http://localhost/api/inspect", { method: "POST", body: JSON.stringify({ text }) }));

  it.each(["hello", "", "send 5 ZEC to my friend", "x".repeat(29), 7, `zcash:${TEST_UA} and more`])("refuses %j before asking for money", async (text) => {
    const res = await post(text);
    expect(res.status).toBe(400);
  });

  it("asks for a payment when there is something to read", async () => {
    const res = await post(`  ${TEST_UA}\n`);
    expect(res.status).toBe(402);
    expect((await res.json()).accepts[0]).toMatchObject({ resource: "/api/inspect", description: "What one Zcash address or payment link says" });
  });
});

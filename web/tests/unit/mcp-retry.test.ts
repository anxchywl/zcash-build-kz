import { describe, expect, it } from "vitest";
import paid from "../../fixtures/api/paid.json";
import { PaymentUncertainError } from "@/features/agent";
import { challenge, COST, json, served, setup, TXID } from "./helpers/mcp";

describe("pay_and_fetch", () => {
  it("counts an uncertain payment as spent and never pays that request again", async () => {
    const t = setup({ sessionZat: 2 * COST });
    t.wallet.send.mockRejectedValueOnce(new PaymentUncertainError("opid-1", "hunter2"));
    const first = await t.run();
    expect(first.isError).toBe(true);
    expect(first.data).toMatchObject({ txid: null, session_left_zat: COST });
    expect(first.data.error).toBe("The payment may have been sent, but there is no answer yet. Do not pay again.");
    expect(first.data.next).toContain(`call_id "${first.data.call_id}"`);
    expect(first.text).not.toContain("hunter2");
    const retry = await t.run({ call_id: first.data.call_id });
    expect(retry.data).toMatchObject({ payment: "no new payment, this call was paid before", api_output: paid.output });
    expect(t.wallet.send).toHaveBeenCalledOnce();
  });

  it("recovers a paid call whose answer is missing, by call id, without paying", async () => {
    let up = false;
    const t = setup({}, (id) => (up ? served(id) : json({ error: "model failed" }, 502)));
    const first = await t.run();
    expect(first.data).toMatchObject({ error: "The payment was sent, but there is no answer yet. Do not pay again.", txid: TXID });
    const callId = first.data.call_id;
    const still = await t.run({ call_id: callId });
    expect(still.data.error).toContain("This retry did not pay. Do not pay again.");
    up = true;
    const recovered = await t.run({ call_id: callId });
    expect(recovered.data).toMatchObject({ call_id: callId, txid: TXID, api_output: paid.output, session_left_zat: 1_000_000 - COST });
    expect(t.seen.filter((s) => s.callId === null)).toHaveLength(1);
    expect(new Set(t.seen.map((s) => s.body)).size).toBe(1);
    expect(t.wallet.send).toHaveBeenCalledOnce();
  });

  it("treats the same request again as a retry, whatever the key order, until it was answered", async () => {
    let up = false;
    const t = setup({}, (id) => (up ? served(id) : json({}, 503)));
    const { data } = await t.run({ body: { a: 1, b: { c: 2, d: 3 } } });
    up = true;
    const again = await t.run({ body: { b: { d: 3, c: 2 }, a: 1 } });
    expect(again.data).toMatchObject({ call_id: data.call_id, payment: "no new payment, this call was paid before" });
    expect(t.wallet.send).toHaveBeenCalledOnce();
    await t.run({ body: { a: 1, b: { c: 2, d: 3 } } });
    expect(t.wallet.send).toHaveBeenCalledTimes(2);
  });

  it.each([402, 404, 409, 410, 429, 500])("never pays on a retry that gets %i", async (status) => {
    const t = setup({}, () => json(status === 402 ? challenge() : { error: "no" }, status));
    const { isError, data, text } = await t.run({ call_id: "unknowncall1" });
    expect(isError).toBe(true);
    expect(data.error).toContain("This retry did not pay. Do not pay again.");
    expect(text).not.toContain("utest1");
    expect(t.seen).toHaveLength(1);
    expect(t.wallet.send).not.toHaveBeenCalled();
  });

  it("does not send a known call id with another body", async () => {
    const t = setup({}, () => json({}, 503));
    const { data } = await t.run();
    const before = t.seen.length;
    expect((await t.run({ call_id: data.call_id, body: { text: "other" } })).data.error).toContain("another request body");
    expect(t.seen).toHaveLength(before);
  });

  it.each([
    ["is for another call", () => json(paid)],
    ["is not a paid answer", () => json({ hello: 1 })],
  ])("does not claim an earlier payment when the answer to a retry %s", async (_name, answer) => {
    const t = setup({}, answer);
    const { data } = await t.run({ call_id: "unknowncall1" });
    expect(data.payment).toBe("no new payment, and this answer does not prove that the call was ever paid");
    expect(data).not.toHaveProperty("price_zat");
    expect(data).not.toHaveProperty("receipt_url");
    expect(t.wallet.send).not.toHaveBeenCalled();
  });

  it("still does not pay again after a retry whose answer proved nothing", async () => {
    const answers = [json({}, 409), json({ hello: 1 })];
    const t = setup({}, (id) => answers.shift() ?? served(id));
    await t.run();
    expect((await t.run()).data.payment).toContain("does not prove");
    expect((await t.run()).data).toMatchObject({ payment: "no new payment, this call was paid before", txid: TXID });
    expect(t.wallet.send).toHaveBeenCalledOnce();
  });

  it("names a simulated retry as simulated", async () => {
    const { data } = await setup({ wallet: null }).run({ call_id: "simulated001" });
    expect(data).toMatchObject({ mode: "simulated, no payment was made", payment: "no new payment, the earlier one was simulated too" });
  });
});

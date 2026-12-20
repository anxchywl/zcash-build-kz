import { beforeEach, describe, expect, it, vi } from "vitest";
import { CallPublicSchema, CallResultSchema } from "@/features/payments";

const infer = vi.hoisted(() => vi.fn(async () => ({ output: "done", model: "m", costCents: 0.1, orderId: "ord_1" })));

// The paywall itself is tested in paywall.test.ts; here it hands the body straight to the handler.
vi.mock("@/features/paywall", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/paywall")>()),
  withPaywall: (handler: unknown) => handler,
}));
vi.mock("@/features/overpay", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/overpay")>()),
  getOverpayClient: () => ({ infer }),
}));

type Handler = (req: Request, ctx: { call: unknown; body: Record<string, string> }) => Promise<Record<string, unknown>>;
const summarize = (await import("@/app/api/summarize/route")).POST as unknown as Handler;
const translate = (await import("@/app/api/translate/route")).POST as unknown as Handler;

const TEXT = "Invoice for ops@example.com, card 4111 1111 1111 1111, due Friday.";
const req = new Request("http://localhost/api/summarize", { method: "POST" });

beforeEach(() => infer.mockClear());

describe("paid routes mask secrets before the model", () => {
  it.each([
    ["summarize", summarize, { text: TEXT }],
    ["translate", translate, { text: TEXT, to: "ru" }],
  ])("%s sends masked text and reports the count only", async (_name, route, body) => {
    const result = await route(req, { call: {}, body });
    const prompt = (infer.mock.calls[0] as unknown as [{ prompt: string }])[0].prompt;
    expect(prompt).toContain("Invoice for [email], card [card], due Friday.");
    expect(prompt).not.toContain("4111");
    expect(prompt).not.toContain("ops@example.com");
    expect(result.redacted).toBe(2);
    expect(JSON.stringify(result)).not.toContain("4111");
    // The body the paywall hashed is untouched, so a retry of the same text matches its call.
    expect(body.text).toBe(TEXT);
  });

  it("reports zero for clean text", async () => {
    const result = await summarize(req, { call: {}, body: { text: "Agents pay per call." } });
    expect(result.redacted).toBe(0);
  });

  it("keeps the count in the stored result", () => {
    expect(CallResultSchema.parse({ model: "m", costCents: 0, output: "x", redacted: 2 }).redacted).toBe(2);
    expect(() => CallResultSchema.parse({ model: "m", costCents: 0, output: "x", redacted: -1 })).toThrow();
    const publicResult = CallPublicSchema.shape.result.parse({ model: "m", costCents: 0, output: "x", redacted: 2 });
    expect(publicResult).toEqual({ model: "m", costCents: 0, redacted: 2 });
  });
});

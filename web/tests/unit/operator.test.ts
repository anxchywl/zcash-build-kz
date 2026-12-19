import { beforeEach, describe, expect, it, vi } from "vitest";

const token = { value: null as string | null, live: false };
vi.mock("@/lib/env", () => ({
  operatorToken: () => {
    if (token.value) return token.value;
    if (!token.live) return null;
    throw new Error("CHAIN_SOURCE=zecd needs OPERATOR_TOKEN in web/.env to protect the dashboard");
  },
}));

const { isOperator, operatorAccess, tokenMatches } = await import("@/lib/operator");
const { OPERATOR_COOKIE } = await import("@/features/paywall");

const SECRET = "test-operator-token-0123456789";
const req = (headers: Record<string, string> = {}) => new Request("http://localhost/api/stats", { headers });

beforeEach(() => {
  token.value = SECRET;
  token.live = true;
});

describe("isOperator", () => {
  it("accepts the bearer token", () => {
    expect(isOperator(req({ authorization: `Bearer ${SECRET}` }))).toBe(true);
  });

  it("accepts the operator cookie", () => {
    expect(isOperator(req({ cookie: `theme=dark; ${OPERATOR_COOKIE}=${SECRET}` }))).toBe(true);
  });

  it("rejects a wrong token in the header and in the cookie", () => {
    expect(isOperator(req({ authorization: "Bearer wrong" }))).toBe(false);
    expect(isOperator(req({ cookie: `${OPERATOR_COOKIE}=${SECRET}x` }))).toBe(false);
  });

  it("rejects a request without a token", () => {
    expect(isOperator(req())).toBe(false);
  });

  it("is open in fixture mode without a token", () => {
    token.value = null;
    token.live = false;
    expect(isOperator(req())).toBe(true);
  });

  it("throws when the chain is live and no token is set", () => {
    token.value = null;
    expect(() => isOperator(req())).toThrow(/OPERATOR_TOKEN/);
  });
});

describe("operatorAccess", () => {
  it("gives the same 401 message for a missing and a wrong token", () => {
    const missing = operatorAccess(req());
    const wrong = operatorAccess(req({ authorization: "Bearer wrong" }));
    expect(missing).toMatchObject({ ok: false, status: 401 });
    expect(wrong).toEqual(missing);
  });

  it("answers 503 with the reason on a live chain without a token", () => {
    token.value = null;
    expect(operatorAccess(req())).toMatchObject({ ok: false, status: 503, error: expect.stringMatching(/OPERATOR_TOKEN/) });
  });
});

describe("tokenMatches", () => {
  it("compares tokens of different lengths without throwing", () => {
    expect(tokenMatches("short", SECRET)).toBe(false);
    expect(tokenMatches(SECRET, SECRET)).toBe(true);
  });
});

describe("POST /api/operator/session", async () => {
  const { POST, DELETE } = await import("@/app/api/operator/session/route");
  const { sessionLimiter } = await import("@/lib/operator");
  const signIn = (body: unknown, ip = "203.0.113.7", host = "localhost") =>
    POST(new Request(`http://${host}/api/operator/session`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }));

  beforeEach(() => sessionLimiter.reset());

  it("sets an httpOnly strict cookie for 12 hours on a match", async () => {
    const res = await signIn({ token: SECRET });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${OPERATOR_COOKIE}=`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toContain("Max-Age=43200");
    expect(cookie).not.toMatch(/Secure/i);
  });

  it("marks the cookie Secure outside localhost", async () => {
    const res = await signIn({ token: SECRET }, "203.0.113.8", "z402.example");
    expect(res.headers.get("set-cookie")).toMatch(/Secure/i);
  });

  it("answers a wrong token with 401 after the fixed delay", async () => {
    const started = Date.now();
    const res = await signIn({ token: "wrong" });
    expect(res.status).toBe(401);
    expect(Date.now() - started).toBeGreaterThanOrEqual(490);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("answers the sixth try in a minute with 429", async () => {
    for (let i = 0; i < 5; i++) expect((await signIn({ token: SECRET })).status).toBe(200);
    expect((await signIn({ token: SECRET })).status).toBe(429);
  });

  it("answers 503 on a live chain without a token", async () => {
    token.value = null;
    expect((await signIn({ token: "anything" })).status).toBe(503);
  });

  it("clears the cookie on DELETE", async () => {
    const res = await DELETE(new Request("http://localhost/api/operator/session", { method: "DELETE" }));
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/);
  });
});

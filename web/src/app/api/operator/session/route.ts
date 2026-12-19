import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiErrorSchema, OPERATOR_COOKIE } from "@/features/paywall";
import { operatorToken } from "@/lib/env";
import { OPERATOR_SESSION_SECONDS, sessionLimiter, tokenMatches } from "@/lib/operator";
import { clientIp } from "@/lib/rate-limit";

const BodySchema = z.object({ token: z.string().min(1).max(256) });
const WRONG_TOKEN_DELAY_MS = 500;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const fail = (status: number, error: string, hint?: string) =>
  NextResponse.json(ApiErrorSchema.parse({ error, hint }), { status });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function cookieOptions(req: Request, maxAge: number) {
  const secure = !LOCAL_HOSTS.has(new URL(req.url).hostname);
  return { httpOnly: true, sameSite: "strict" as const, secure, path: "/", maxAge };
}

/** Sets the operator cookie when the token matches. In fixture mode without a token the
 *  dashboard is open, so any sign-in succeeds without a cookie. */
export async function POST(req: Request) {
  if (!sessionLimiter.hit(clientIp(req))) return fail(429, "Too many tries", "Wait a minute and try again");
  let expected: string | null;
  try {
    expected = operatorToken();
  } catch (err) {
    return fail(503, (err as Error).message);
  }
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Send JSON with a token");
  if (expected === null) return NextResponse.json({ ok: true, open: true });
  if (!tokenMatches(body.data.token, expected)) {
    await sleep(WRONG_TOKEN_DELAY_MS);
    return fail(401, "This token does not match");
  }
  const res = NextResponse.json({ ok: true, open: false });
  res.cookies.set(OPERATOR_COOKIE, body.data.token, cookieOptions(req, OPERATOR_SESSION_SECONDS));
  return res;
}

/** Signs out by clearing the cookie. */
export async function DELETE(req: Request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(OPERATOR_COOKIE, "", cookieOptions(req, 0));
  return res;
}

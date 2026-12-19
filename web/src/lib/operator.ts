import { createHash, timingSafeEqual } from "node:crypto";
import { operatorToken } from "@/lib/env";
import { createRateLimiter } from "@/lib/rate-limit";
import { OPERATOR_COOKIE } from "@/features/paywall";

export const OPERATOR_SESSION_SECONDS = 12 * 3600;
/** Sign-in tries per IP per minute. */
export const sessionLimiter = createRateLimiter({ limit: 5, windowMs: 60_000 });

/** Hashing first gives both sides the same length, so the compare leaks neither content nor length. */
export function tokenMatches(given: string, expected: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

function cookieValue(req: Request, name: string): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function presented(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return auth.slice("Bearer ".length).trim();
  return cookieValue(req, OPERATOR_COOKIE);
}

/** True for the right bearer token or operator cookie, and always in fixture mode without a token.
 *  Throws when the chain is live and no OPERATOR_TOKEN is set. */
export function isOperator(req: Request): boolean {
  const expected = operatorToken();
  if (expected === null) return true;
  const given = presented(req);
  return given !== null && tokenMatches(given, expected);
}

export type OperatorAccess = { ok: true } | { ok: false; status: 401 | 503; error: string; hint?: string };

/** One message for a missing and a wrong token, so the answer does not say which it was. */
export function operatorAccess(req: Request): OperatorAccess {
  try {
    if (isOperator(req)) return { ok: true };
    return { ok: false, status: 401, error: "Operator token required", hint: "Sign in on the dashboard or send Authorization: Bearer <token>" };
  } catch (err) {
    return { ok: false, status: 503, error: (err as Error).message };
  }
}

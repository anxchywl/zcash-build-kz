# Brief api-1-paywall: withPaywall middleware

**Lane:** api
**Executor:** Max
**Branch:** `pkg/api-1-paywall`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** core-1 for the real store (build against its interface; tests use a fake)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
Any Next.js route becomes paid with one wrapper: no payment gives 402 with a challenge, a paid retry runs the handler once. Must-have 1.

## Context
- `withPaywall(handler, { route, priceZat, minConfirmations = 0, ttlSeconds = 600 })` returns a route handler `(req: Request) => Promise<Response>`. `handler(req, { call, body })` returns `{ output, model, costCents }`.
- No `x-payment` header: validate the body with the route's schema first (400 or 413), rate limit by IP (10 challenges per minute, 429), `createCall` with `requestHash` = sha256 of the canonical JSON body, answer 402 with the x402 body `PaymentChallengeSchema`: one `accepts` entry, scheme `zcash-shielded`, network `zcash-testnet` or `zcash-mainnet`, `maxAmountRequired` as a zatoshi string, `payTo` the call address, `extra.uri` from `buildPaymentUri` in `@/lib/zcash`, `extra.feeHintZat` 10000.
- Before writing it, read the public x402 spec (github.com/coinbase/x402, the 402 body and the X-PAYMENT header) and list in the report every field where our shape differs and why. Do not change the frozen schema; ask the moderator if a difference matters.
- With the header: decode base64url and parse `PaymentPayloadSchema` (malformed or wrong scheme or network: 400); `refreshCall`; unknown 404; body hash differs 409; served returns the stored result (200), or 410 with hint "The result was deleted 24 hours after it was served" when `isPurged(call)`; not paid and expired with nothing seen 410; not paid 402 with the current status and `missingZat`; paid runs the handler, `markServed`, 200 `PaidResponseSchema` with `toPublic(call)`. Concurrent retries: a per-call in-process lock so the handler runs once.
- Handler error: 502 with `ApiErrorSchema` and hint "Payment is kept. Retry with the same call id." The call stays paid and unserved.
- `ChainUnavailableError`: 503, never a paid state.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/features/paywall/index.ts`
- `src/features/paywall/with-paywall.ts`
- `src/features/paywall/challenge.ts`
- `src/lib/rate-limit.ts`
- `tests/unit/paywall.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`@/features/payments` exactly as in SPEC.md, Architecture: `createCall`, `getCall`, `refreshCall`, `isPaid`, `markServed`, `listCalls`, `recordTopup`, `listTopups`, `toPublic` (drops address, memo and txids), `toOperator`. Schemas in `src/features/payments/schema.ts` are frozen; do not edit that file. HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Write `challenge.ts`: `toChallenge(call, network): PaymentChallenge`.
2. Write `lib/rate-limit.ts`: in-memory sliding window per key.
3. Write `with-paywall.ts` with the rules above; export from `index.ts` next to the schemas.
4. Tests with a fake payments module, including a malformed `x-payment` (400), (vi.mock of `@/features/payments`): every status code above, idempotent retry, two concurrent retries run the handler once, 429.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Every `POST /api/summarize` case in SPEC.md, Edge cases, except the Overpay ones (api-3).

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test -- paywall` passes with one test per status code.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
The summarize route itself (api-3). Persisting rate limits.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

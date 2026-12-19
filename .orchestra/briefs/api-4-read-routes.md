# Brief api-4-read-routes: Read routes and operator access

**Lane:** api
**Executor:** Max
**Branch:** `pkg/api-4-read-routes`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** core-1 (calls), api-2 (balance)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
The dashboard, the try page and the receipt read real data: one call, the call list and the stats. Demo steps 2, 4 and 5.

## Context
- Public: `GET /api/calls/:id`: `refreshCall(id)` then `toPublic` (no address, memo or txids); 404 with `ApiErrorSchema`. Validate the id with the `Call` id regex first (400).
- Operator only: `GET /api/calls?limit=50` (`listCalls`, `toOperator` each; limit 1 to 200) and `GET /api/stats`. `lib/operator.ts` exports `isOperator(req)`: true for `Authorization: Bearer <token>` or the httpOnly cookie `z402_operator` equal to `operatorToken()` (constant-time compare). No or wrong token: 401 with one message for both. `operatorToken()` returns null in fixture mode without a token: then the routes are open and the response says fixture. If it throws (live chain, no token): 503 with the reason.
- `POST /api/operator/session` `{ token }`: on match sets `z402_operator` (httpOnly, `SameSite=Strict`, `Secure` outside localhost, 12 h); wrong token 401 after a fixed 500 ms delay; `DELETE` clears it. Rate limit 5 tries per minute per IP with `lib/rate-limit.ts`.
- `GET /api/stats`: from calls (served count, earned zatoshi of served calls, AI cost sum) plus `getOverpayClient().balance()`; when Overpay fails, `overpayBalanceCents: null` and the rest still answers 200. `lastTopup` from `listTopups`.
- Stats count only calls of the current `ZCASH_NETWORK`, so testnet TAZ and the mainnet sale are never added together.
- `ChainUnavailableError` gives 503. Every response parsed with its schema before sending.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/api/calls/route.ts`
- `src/app/api/calls/[id]/route.ts`
- `src/app/api/stats/route.ts`
- `src/features/stats/index.ts`
- `src/features/stats/compute.ts`
- `src/app/api/operator/session/route.ts`
- `src/lib/operator.ts`
- `tests/unit/operator.test.ts`
- `tests/unit/stats.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`@/features/payments` exactly as in SPEC.md, Architecture: `createCall`, `getCall`, `refreshCall`, `isPaid`, `markServed`, `listCalls`, `recordTopup`, `listTopups`, `toPublic` (drops address, memo and txids), `toOperator`. Schemas in `src/features/payments/schema.ts` are frozen; do not edit that file. HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Write `features/stats/compute.ts`: pure `computeStats(calls, topups, balance, meta)`, exported from `features/stats/index.ts`.
2. Write `lib/operator.ts` and the session route.
3. Replace the three stub routes; the two operator routes check `isOperator`.
4. Tests for `computeStats`, the null balance case, and `isOperator` (header, cookie, wrong token, fixture mode with no token).

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Overpay unreachable: balance null, 200.
- Unknown id 404, malformed id 400.
- Operator routes: no token 401, wrong token 401, live chain without a token 503, brute force 429.
- zecd down 503.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `curl -s localhost:3000/api/stats` prints a body that matches `StatsSchema`.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Accounts or more than one operator.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

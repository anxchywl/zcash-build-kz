# Brief ui-3-dashboard: Dashboard

**Lane:** ui
**Executor:** Nurs
**Branch:** `pkg/ui-3-dashboard`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** none (screens build against the route stubs on main, which serve `fixtures/api/*.json`); ui-1 components

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
The operator sees what the API sold and what the AI cost: earned ZEC, served calls, AI cost, Overpay balance and the last top-up, then a live list of calls. Demo steps 2 and 5.

## Context
- Operator only. Without a valid cookie both routes answer 401: show a sign-in form (one password field "Operator token", button "Sign in") that `POST`s `{ token }` to `/api/operator/session`, then reloads the data; wrong token keeps the input and says so; 429 says to wait a minute. A "Sign out" text button sends `DELETE`. In fixture mode without a token the routes are open and `FixtureBanner` shows.
- `GET /api/stats` (`StatsSchema`) and `GET /api/calls?limit=50` (`CallsListSchema` of `CallOperator`, so address, memo and txids are here and only here), polled every 3 s while the tab is visible.
- Stats row: earned (`Amount`), served calls, AI cost in dollars with cents, Overpay balance ("unavailable" when null), last top-up with its txid in `Mono` and time.
- Calls table: time (relative under 24 h), `Status`, amount, AI cost and margin (labelled "testnet, nominal" when `network` is `test`), compact `Timeline`, txid in `Mono` with copy, receipt link to `/calls/<id>`. Numbers right-aligned, tabular. On phones each call is a row block with the same fields.
- `FixtureBanner` when `source` or `overpaySource` is `fixture`.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/dashboard/page.tsx`
- `src/features/dashboard/*`
- `tests/e2e/dashboard.spec.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Stats row with its own loading and error.
2. Calls table and phone list.
3. Polling that stops when the tab is hidden.
4. Empty state with a link to `/try`.
5. Sign-in form, 401 and 429 states, sign out.
6. e2e test on fixtures: five rows, one per status.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- `/dashboard` cases in SPEC.md, Edge cases: no calls, 100+ calls, Overpay unreachable, relative times, right-aligned numbers.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. Dashboard on fixtures at 375 px and desktop, one screenshot.
4. Empty, loading, error and success states work at 375, 768, 1280 and 1600 px in the built-in browser; keyboard only works; targets 44 px.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` and `npm run test:e2e` pass.

## Out of scope
Auth. Charts.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

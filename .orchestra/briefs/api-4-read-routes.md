# Brief api-4-read-routes: Read routes

**Lane:** api
**Executor:** Max
**Branch:** `pkg/api-4-read-routes`, in its own worktree, cut from `main` after `docs: z402 spec, design and briefs`
**Depends on:** core-1 (calls), api-2 (balance)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
The dashboard, the try page and the receipt read real data: one call, the call list and the stats. Demo steps 2, 4 and 5.

## Context
- `GET /api/calls/:id`: `refreshCall(id)` then `toPublic`; 404 with `ApiErrorSchema`. Validate the id with the `Call` id regex first (400).
- `GET /api/calls?limit=50`: `listCalls`, `toPublic` each; limit 1 to 200.
- `GET /api/stats`: from calls (served count, earned zatoshi of served calls, AI cost sum) plus `getOverpayClient().balance()`; when Overpay fails, `overpayBalanceCents: null` and the rest still answers 200. `lastTopup` from `listTopups`.
- `ChainUnavailableError` gives 503. Every response parsed with its schema before sending.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/api/calls/route.ts`
- `src/app/api/calls/[id]/route.ts`
- `src/app/api/stats/route.ts`
- `src/features/paywall/stats.ts`
- `tests/unit/stats.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`@/features/payments` exactly as in SPEC.md, Architecture: `createCall`, `getCall`, `refreshCall`, `isPaid`, `markServed`, `listCalls`, `recordTopup`, `listTopups`, `toPublic`. Schemas in `src/features/payments/schema.ts` are frozen; do not edit that file. HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `CALL_HEADER` (`x-zcash-call`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Write `stats.ts`: pure `computeStats(calls, topups, balance, meta)`.
2. Replace the three stub routes.
3. Tests for `computeStats` and the null balance case.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Overpay unreachable: balance null, 200.
- Unknown id 404, malformed id 400.
- zecd down 503.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `curl -s localhost:3000/api/stats` prints a body that matches `StatsSchema`.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Auth on the dashboard (the operator view is public in the demo; README says so).

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

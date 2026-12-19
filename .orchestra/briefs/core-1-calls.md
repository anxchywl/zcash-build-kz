# Brief core-1-calls: Calls store and lifecycle

**Lane:** core
**Executor:** Askar
**Branch:** `pkg/core-1-calls`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** none (uses the frozen schemas on main)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
The paywall can create a call with its own address, read it back, mark it served and list calls. This is the state behind every step of the demo.

## Context
- `Call`, `CallOperator`, `CallPublic`, `Topup` are in `src/features/payments/schema.ts` (frozen). `src/features/payments/index.ts` already re-exports them; you add the functions there.
- A call id is 12 chars `[a-z0-9]`, from `crypto.randomBytes`. Memo is `z402:<id>`. Address comes from `getChainClient().newAddress()`.
- Storage: one JSON file `web/.data/z402.json` (`{ calls: Call[], topups: Topup[] }`), path from `process.cwd()`. Writes go through one in-process queue (promise chain) and an atomic rename, so two requests never interleave. Validate with the schemas on read.
- `refreshCall` is a stub here that returns `getCall(id)`; core-2 replaces it in `refresh.ts`.
- `isPaid(call)`: status `seen` with `minConfirmations` 0, or `confirmed`, and `paidZat >= amountZat`.
- `markServed` sets `servedAt` and `result` once; a second call returns the stored call unchanged.
- The prompt text is never stored (only `requestHash`). The model output is purged `PURGE_AFTER_HOURS` (default 24, `env()` in `src/lib/env.ts`) after `servedAt`: `result.output` becomes the empty string, `model` and `costCents` stay. Purge runs inside `readStore()` on every read, so no timer is needed. Export `isPurged(call)` for api-1.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/features/payments/index.ts`
- `src/features/payments/store.ts`
- `src/features/payments/calls.ts`
- `src/features/payments/refresh.ts` (stub only; core-2 owns it after this merges)
- `tests/unit/payments-calls.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`@/features/payments` exactly as in SPEC.md, Architecture: `createCall`, `getCall`, `refreshCall`, `isPaid`, `markServed`, `listCalls`, `recordTopup`, `listTopups`, `toPublic` (drops address, memo and txids), `toOperator`. Schemas in `src/features/payments/schema.ts` are frozen; do not edit that file.

## Steps
1. Write `store.ts`: `readStore()`, `writeStore(fn)` with the queue and atomic rename; create the folder and file on first write.
2. Write `calls.ts`: `createCall`, `getCall`, `isPaid`, `markServed`, `listCalls` (newest first, `limit` default 50, max 200), `recordTopup`, `listTopups`, `toOperator` (parse with `CallOperatorSchema`), `toPublic` (parse with `CallPublicSchema`: no address, memo or txids).
3. Write the `refreshCall` stub in `refresh.ts` and export everything from `index.ts`.
4. Tests with a temp cwd: 100 calls give 100 distinct ids (the fixture client may repeat addresses, so assert ids only), markServed is idempotent, 20 concurrent `createCall` do not lose a write, `toOperator` drops `requestHash` and `result.output`, `toPublic` also drops `address`, `memo` and `payment.txids`; a call served 25 hours ago reads back with an empty output.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Two tabs or two retries at once: the queue serialises writes; `markServed` twice keeps the first result.
- Corrupt or missing store file: missing creates an empty store; corrupt throws a clear error, never silently resets.
- Amounts: integer zatoshi only; `createCall` rejects 0, negative and non-integer amounts.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test -- payments-calls` prints the new tests passing.
3. A short note in the report on how the queue prevents lost writes.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Matching payments to calls (core-2). Any HTTP route. Any database or new library.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

# Brief core-4-topup: Overpay top-up CLI

**Lane:** core
**Executor:** Askar
**Branch:** `pkg/core-4-topup`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** api-2 (OverpayClient interface; use its fixture until it merges), core-3 (SpendClient)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
`npm run topup` loads Overpay credits with real mainnet ZEC when the balance is low, so the demo service pays its own AI. Demo step 5.

## Context
- Mainnet zecd in light mode with the spending wallet `treasury` (`zecdMainConfig()`) and its watch-only twin `treasury_watch` (UFVK import, read by the server in the mainnet run). The treasury starts empty and is funded only by the one real mainnet call, so the top-up spends exactly what that call earned. Set up both wallets on Saturday night; never put either key in the repo.
- Add `--from-calls <callId,...>`: the plan checks those mainnet calls are served and have 10 confirmations, and the amount to send is their earnings minus the ZIP-317 fee; record the callIds in the top-up so core-6 writes `fundedByCallIds`.
- Overpay: `getOverpayClient().balance()` and `.allowanceAddress()` (a standing `u1`, credited after 3 confirmations). If `balanceCents >= TOPUP_THRESHOLD_CENTS` do nothing.
- Amount: `TOPUP_AMOUNT_CENTS` (min 100) converted to zatoshi with a ZEC/USD rate the script fetches once and prints with its time; refuse if the rate is older than 10 minutes. Send with the SpendClient from core-3 pointed at the mainnet config. Record the result with `recordTopup`.
- Spend only notes with 10 or more confirmations (CLAUDE.md rule); if zecd refuses for that reason, print "waiting for confirmations" and exit 0.
- Same CLI rules as core-3: `tsx`, `npm run topup` is already in `package.json`; do not edit it.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/features/topup/index.ts`
- `src/features/topup/plan.ts`
- `scripts/topup.ts`
- `tests/unit/topup-plan.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`OverpayClient` and `SpendClient` as in SPEC.md. `recordTopup(t: Topup)` from `@/features/payments`.

## Steps
1. Write `plan.ts`: pure `planTopup({ balanceCents, thresholdCents, amountCents, usdPerZec, rateAt, now })` returning skip or `{ amountZat }`.
2. Write `scripts/topup.ts`: read balance, plan, fetch allowance address, check it is a mainnet unified address, send, record, print txid and the explorer link.
3. Tests for `planTopup`: over threshold, stale rate, minimum 100 cents, integer zatoshi.
4. The real sale by Sunday 15:00: run the gateway with `ZCASH_NETWORK=main`, Max pays one call from `/try`, wait for 10 confirmations, run `npm run topup -- --from-calls <id>`. Put both txids in the report and record the run as a short clip with the time on screen for ui-5.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Balance over threshold: does nothing, says so.
- Notes under 10 confirmations: waits, says so.
- No allowance address or Overpay down: stops with the reason.
- Rate missing or stale: refuses.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test -- topup-plan` passes.
3. `npm run topup` with `OVERPAY_SOURCE=fixture` prints the plan and stops before sending (dry run flag `--dry-run`).
4. Real run: mainnet txid in the report.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Running the top-up from the web server. Automatic schedules.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

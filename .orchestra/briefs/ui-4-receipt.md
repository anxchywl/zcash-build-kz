# Brief ui-4-receipt: Receipt page

**Lane:** ui
**Executor:** Nurs
**Branch:** `pkg/ui-4-receipt`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** none (screens build against the route stubs on main, which serve `fixtures/api/*.json`); ui-1 components

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
Anyone with a call id can see that the call was paid and served, with block height and timeline but no address, memo or txid, and a plain table of what Zcash hides and what still leaks. Demo step 4.

## Context
- `GET /api/calls/:id` gives `CallPublic`. Show: status, amount and paid amount (overpaid and underpaid stated), block height, `late` note, model and AI cost, the full `Timeline`.
- The hidden and visible table: hidden on chain (sender, amount, memo, link between calls); visible to the operator (amount, memo, time, IP); visible to Overpay and the model (the text). Wording from SPEC.md, Threat model. One line under it explains why the receipt has no address, memo or txid: the page is public to anyone with the call id, so it never republishes what the viewing key protects; the payer has the txid in their own wallet.
- Show `FixtureBanner` when `GET /api/health` reports `source: fixture`.
- Print stylesheet: one page, no navigation.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/calls/[id]/page.tsx`
- `src/features/receipt/*`
- `tests/e2e/receipt.spec.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Receipt layout with all fields.
2. Hidden and visible table.
3. Print styles.
4. e2e test on fixtures: served, underpaid, unknown id.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- `/calls/[id]` cases in SPEC.md, Edge cases: unknown id, expired, underpaid, served, print.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. Receipt on fixtures at 375 px and desktop, one screenshot.
4. Empty, loading, error and success states work at 375, 768, 1280 and 1600 px in the built-in browser; keyboard only works; targets 44 px.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` and `npm run test:e2e` pass.

## Out of scope
Editing or deleting calls.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

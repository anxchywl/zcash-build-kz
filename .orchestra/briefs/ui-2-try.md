# Brief ui-2-try: Try page

**Lane:** ui
**Executor:** Nurs
**Branch:** `pkg/ui-2-try`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** none (screens build against the route stubs on main, which serve `fixtures/api/*.json`); ui-1 components (start with plain elements, swap when ui-1 merges)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
A person without an agent pastes text, pays 0.001 TAZ by scanning a QR with Zingo, watches the payment be seen and gets the summary with a link to its receipt. Demo step 3.

## Context
- Flow: `POST /api/summarize { text }` without header gives 402 and an x402 `PaymentChallenge`; read `accepts[0]` (`maxAmountRequired`, `payTo`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `statusUrl`). Show the QR of `extra.uri` (`qrcode` package, already installed), the URI with copy, an "Open in wallet" link (`href={uri}`), the amount plus the network fee hint and the `Timeline`. Poll `GET {statusUrl}` every 2 s. When `payment.status` is `seen` or `confirmed` and paid, `POST` again with header `x-payment` set to base64url of `{ x402Version: 1, scheme: "zcash-shielded", network, payload: { callId } }` and the same body; show `output` and a link to `receiptUrl`.
- The same page runs in the mainnet sale: read the network from `accepts[0].network` and say "mainnet, real ZEC" next to the amount when it is `zcash-mainnet`.
- State in the URL: `/try?call=<id>`; text in `sessionStorage` under `z402:text:<id>`, so refresh and back work.
- Show `FixtureBanner` when `GET /api/health` reports `source: fixture`.
- Under the payment panel, one line: pay from a shielded balance; a payment straight from a transparent address works but makes its sender and amount public.
- 402 with `underpaid`: say how many zatoshi are missing. 410: the request expired, offer a new one. 409: the text changed, offer to restore it. 502: payment is kept, retry button.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/try/page.tsx`
- `src/features/try/*`
- `tests/e2e/try.spec.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Text step with a prefilled example the user can clear, 8000 char counter, inline validation.
2. Payment panel with QR, URI, amount, Timeline and polling.
3. Result step with output and receipt link.
4. URL and sessionStorage state.
5. e2e test on fixtures: submit, see QR, (stub) retry shows output.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- `/try` cases in SPEC.md, Edge cases: empty text, long Cyrillic and Kazakh text, refresh mid-flow, back, two tabs, slow network, QR at 375 px, copy URI.
- Every 4xx and 5xx above with its message next to the step.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. The full flow on fixtures at 375 px and desktop, one screenshot.
3. On testnet once api-3 lands: a Zingo payment from a phone, paste the txid.
4. Empty, loading, error and success states work at 375, 768, 1280 and 1600 px in the built-in browser; keyboard only works; targets 44 px.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` and `npm run test:e2e` pass.

## Out of scope
Wallet code. Russian and Kazakh copy (later brief).

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

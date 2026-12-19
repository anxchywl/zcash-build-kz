# Brief api-3-summarize: Summarize route

**Lane:** api
**Executor:** Max
**Branch:** `pkg/api-3-summarize`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** api-1, api-2

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
`POST /api/summarize` is a real paid route: 0.001 TAZ buys one summary from a model through Overpay. Demo steps 2 and 3.

## Context
- Replace the stub in `src/app/api/summarize/route.ts` with `export const POST = withPaywall(handler, { route: "summarize", priceZat: env().PRICE_ZAT })`.
- Handler: `getOverpayClient().infer({ model, prompt })` with the system prompt from api-2 and the user text. Empty output is an error (502). Return Overpay's real `costCents` so `markServed` stores it and the dashboard shows the margin per call.
- The route runs unchanged in the mainnet sale (`ZCASH_NETWORK=main`, `PRICE_ZAT` about 300000); the 402 body then says `zcash-mainnet`.
- Add `demo/input.txt`: one paragraph we wrote ourselves about z402 (no third-party text) for the video.
- Add an e2e test that posts without a header and gets 402 with a valid challenge in fixture mode.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/api/summarize/route.ts`
- `demo/input.txt`
- `tests/e2e/summarize.spec.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files.

## Steps
1. Write the route.
2. Write `demo/input.txt`.
3. Write the e2e test.
4. Testnet run with `CHAIN_SOURCE=zecd` and `OVERPAY_SOURCE=live`: pay from Zingo or `npm run agent`, paste the 200 body.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Every `POST /api/summarize` case in SPEC.md, Edge cases, including Overpay 402 or timeout and empty output.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `curl -si -X POST localhost:3000/api/summarize -H 'content-type: application/json' -d '{"text":"hi"}'` prints `402` and the challenge.
3. The testnet run output.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Other paid routes.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

# api-19-site-ux

From Max, Dec 20 ~15:30:  Push by 18:00 UTC+5, one item per commit, push after each so the moderator can merge early. Freeze is 20:00.

## 1. "Try to cheat" on `/evidence`
A short section on `/evidence`, "What the server refuses", with three or four buttons. Each sends a real request to this server, pays nothing, and shows the real HTTP status and message it got back:
- reuse a paid call from `docs/evidence.json` for a different text (expect the "differs" refusal);
- a payment header for a call id that does not exist;
- a call for the other network, or an expired call, whichever the API really refuses today.
Read the paywall code first and use only refusals it really makes. Copy: plain, "Real answers from this server. Nothing is paid." No fake states; if a request fails for another reason, show that.
Files: `features/site-pages/*` (Evidence and a new small client part), `tests/e2e` for it.

## 2. Break-even line
On `/evidence` or `/pricing`: the price of one call, the real Overpay cost of one call from our own orders (name the source, e.g. the median of the orders in `docs/evidence.json` or the stored order cost), the margin, and the ZEC price in USD at which one call pays for its model. If no real cost is stored, say so and show only the price. Integer zatoshi and cents in code; conversions only for display.
Files: `features/site-pages/*`, `features/stats/*` read only unless a pure helper is needed there.

## 3. Payer notes on `/try`
Next to the payment step: "Do not edit the memo, it tells us which call you paid." and, in the wallet help, that Zingo should use the server `testnet.zec.rocks:443`, the one this site reads. Treat a payment with no memo exactly as today.
Files: `features/try/messages.ts` and the payment step component only.

## Not yours
`features/agent/*`, `features/paywall/*`, `features/overpay/*`, the README (core-42 and the moderator own those).

## Checks
`npm run typecheck`, `npm test`, `npm run test:e2e`, `.orchestra/check.sh`. UI at 375 px and desktop in the built-in browser, both themes. Report with real output on `status/api`.

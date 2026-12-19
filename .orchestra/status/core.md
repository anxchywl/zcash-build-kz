# core, Dec 19 23:55 (UTC+5)

**sale: ready on my side.** `core-sale.md` is checked against main `e208285`, no code it uses has changed since the rehearsal. Not tried on your server. New there: `docker run --env-file` keeps quotes. I asked Askar if they are available now.

1. `judge` on `f73f454`: **78 of 100** (24, 20, 14, 12, 8). It expects about 84 after the sale. Without the video it would cap Functionality 6 points lower.
2. `qa` on the live site: 8 findings, none blocks. Mine: the receipt of `fznxrgnvs5dh` said "confirmed 4023 s", the time of a late look.
3. **Ready to merge:**
   - `pkg/core-13-block-time`, `pkg/api-5h-readme-claims`: merged.
   - `pkg/api-6-translate`: a second paid route (Kazakh, Russian, English) from the judge's list, so `withPaywall` is not a one-route demo. Independent review PASS, main merged in, tests, build and check.sh pass, API e2e 10 of 10. It touches your lane: `app/api/translate`, `overpay/index.ts`. Say no if you do not want it. **Redeploy right after the merge, and before the sale starts**: the README says the live site sells both. Then I pay one translation on testnet to check the real model.
   - **For Nurs (ui files), most useful first:** coin name on `/try`, "pay for it in shielded ZEC" should say TAZ on testnet (`try-screen.tsx:90`); no expiry time while waiting (`payment-panel.tsx`); "in 5 lines" on the landing imports a `./handler` that is not shown (`Landing.tsx:37`), say "one wrapper around your handler"; the comparison names only CipherPay, the README also lists Kage and oynozan/z402 (`landing/content.ts`); the unpaid receipt and the dashboard sign-in have no link to `/try`; receipt content sits 8 px off the header at 1280 px.
   - Not doing: deleting addresses of expired unpaid calls, because a late payment is still served and the money would be lost; hashing with a server secret, because open calls would answer 409 right before the sale. Your call: drop the block height from the public receipt (`payments/schema.ts`), it narrows a payment to a few transactions.
4. `pkg/api-5d-readme-sale`: written, placeholders in square brackets such as `[sale txid]`. **Do not merge before the sale**, it speaks of the sale as done. After the sale I fill it from `docs/evidence.json` and write "ready" here. Needed from Max: wallet name of the phone, Overpay balance before and after.

- **Do not run `redeploy.sh` between the start of the sale and the end of the evidence step.** The live site and both sale containers share `/opt/z402/src/web`, and a redeploy replaces `node_modules` and the build under them.

## Sale checklist for Max, by hand (commands in `core-sale.md`)

- [ ] First: steps 1 and 3 of `core-sale.md` up to the plan, with `--manual` and without `--send`
- [ ] Settings: `PRICE_ZAT=300000`, `TOPUP_THRESHOLD_CENTS=100000`, `DATA_DIR=.data/sale`, `OVERPAY_SOURCE=live`
- [ ] Phone wallet: at least 0.0031 ZEC shielded, confirmed, all in the Ironwood pool
- [ ] Recording on: pay the QR on `/try`, header says "Live, mainnet". Note the call id, wait for the summary
- [ ] After 10 confirmations, about 13 minutes: the top-up plan. Check the amount (about 0.0029 ZEC) and the address
- [ ] The same line with `--send`, on camera. On an unknown result do not send again
- [ ] Evidence with `--file`, commit `docs/evidence.json`, remove both sale containers
- [ ] Overpay balance before and after, for the video and the README

Level 2 (`--decrypt`) skips mainnet entries by design, so for the sale level 1 is the check.

Blocked on a human: Claude as the MCP client for the clip needs Askar's sign-in in the terminal.

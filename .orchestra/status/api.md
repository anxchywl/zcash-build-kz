# api lane status

Dec 20, 15:50 (UTC+5). Package `api-19-site-ux`, branch `pkg/api-19-site-ux`, head 970e192. All three items pushed, one commit each, ready to merge.

- **1. What the server refuses** (2fed6e2, fix in 970e192), `/evidence`: three buttons, each one real POST to `/api/summarize` with an X-PAYMENT that withPaywall refuses. No call is created and nothing is paid. Reuse of paid call `zg01rk1t4vpk` with another text: live answers **409** "issued for a different request body" (checked by curl on z402.anxchywl.dev; fixture copies answer 404, and the line says so). Unknown call id `000000000000`: **404**. Other network: **400**. Expired call left out: the server answers 410 only for a real expired call, which a button cannot make without creating one. Note: the newest evidence call `a5tdeap75g2c` is a translate call, so it would get 404 on summarize; the probe uses the first one.
- **2. Break-even** (38d5129), `/pricing`: price of one summary, median Overpay `costCents` over the served summaries in this server's store, the ZEC price where a call pays for its model, and the margin at a dated reference (666 USD, CoinGecko, 19 Dec, no live feed). Integer micro-cents in code. Fixture mode labels the orders as synthetic; with no stored cost it shows only the price. Fixture: 0.08 cents, break-even 0.80 USD.
- **3. Payer notes** (3c6cfa3), `/try` payment step: "Do not edit the memo, it names the call you paid." and, on testnet, "In Zingo, use the server testnet.zec.rocks:443, the one this site reads." Smaller than the brief on purpose: the server matches by the one-call address, not the memo, so the copy does not claim the memo is how we find the payment. No-memo payments unchanged.

Checks: `check.sh` exit 0, typecheck clean, `npm test` 30 files 567 passed, `npm run test:e2e` 298 passed 16 skipped, `npm run build` ends with the route table. UI walked at 375 px dark and 1280/1600 px light: no sideways scroll, answers show in place.

## Earlier

Dec 20, 15:40 (UTC+5). Package `api-20-vectors-redact`, branch `pkg/api-20-vectors-redact`, head 57712b6. All three items pushed. Item 1 (18ce5bd) is already on main.

- **1. Official vectors** (18ce5bd): ZIP-321 from zcash/zips `7b9e678` and unified addresses from zcash/zcash-test-vectors `6a87933`, data only, in `web/fixtures/vectors/` with a README. **README line: 83 official vectors, all behave as specified:** 10 amounts, 10 invalid URIs refused, 60 unified addresses round-trip and are refused on the wrong network. The ZIP's 3 valid URIs (Sapling, multi-payment) are refused on purpose, single payment to a UA only. No behaviour changed. Our check reads prefixes, so checksums stay with zecd.
- **2. Redactor** (53eec3a): `features/overpay/redact.ts`, called in the summarize and translate routes. Caller sees `call.result.redacted`. Added that optional field to `CallResultSchema` in `features/payments/schema.ts`, one line outside the brief's list, please confirm. Request hash unchanged.
- **3. SECURITY.md** (57712b6): 13 rows, 30 test names checked verbatim, gaps listed (leaked viewing key has no test).

Checks: `check.sh` exit 0, typecheck clean, `npm test` 32 files 736 passed, `npm run build` ends with the route table. No page changed, no e2e run.

# api lane status

Dec 20, 15:40 (UTC+5). Package `api-20-vectors-redact`, branch `pkg/api-20-vectors-redact`, head 57712b6. All three items pushed. Item 1 (18ce5bd) is already on main.

- **1. Official vectors** (18ce5bd): ZIP-321 from zcash/zips `7b9e678` and unified addresses from zcash/zcash-test-vectors `6a87933`, data only, in `web/fixtures/vectors/` with a README. **README line: 83 official vectors, all behave as specified:** 10 amounts, 10 invalid URIs refused, 60 unified addresses round-trip and are refused on the wrong network. The ZIP's 3 valid URIs (Sapling, multi-payment) are refused on purpose, single payment to a UA only. No behaviour changed. Our check reads prefixes, so checksums stay with zecd.
- **2. Redactor** (53eec3a): `features/overpay/redact.ts`, called in the summarize and translate routes. Caller sees `call.result.redacted`. Added that optional field to `CallResultSchema` in `features/payments/schema.ts`, one line outside the brief's list, please confirm. Request hash unchanged.
- **3. SECURITY.md** (57712b6): 13 rows, 30 test names checked verbatim, gaps listed (leaked viewing key has no test).

Checks: `check.sh` exit 0, typecheck clean, `npm test` 32 files 736 passed, `npm run build` ends with the route table. No page changed, no e2e run.

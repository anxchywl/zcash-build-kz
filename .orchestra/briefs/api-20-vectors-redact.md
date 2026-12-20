# api-20-vectors-redact

From Max, Dec 20 ~15:30:  Push by 18:00 UTC+5, one item per commit, push after each. Freeze is 20:00.

## 1. Official test vectors
Test `src/lib/zcash/zip321.ts` and `address.ts` against official vectors: ZIP-321 examples from the ZIP text (zcash/zips, zip-0321) and unified address vectors from zcash-hackworks/zcash-test-vectors where our code handles them. Vendor only the vectors you use into `web/fixtures/vectors/` with the source URL and commit in a README there. Do not change behaviour to make a vector pass without telling the moderator. Tell the moderator the exact count that passes, for one README line.

## 2. Secret redactor before Overpay
Before the text of a paid call goes to the model, mask obvious secrets: private key blocks, API-key-like tokens (sk-..., ghp_..., AKIA..., long hex or base64 secrets), card numbers that pass Luhn, IBANs, email addresses, and Zcash spending or seed material (a 24-word BIP39-like run, `secret-extended-key`). Replace each with a short tag such as `[card]`. The answer to the caller says how many were masked (one field, e.g. `redacted: 2`), never what. The HMAC of the original text stays as it is, so the same text still matches its paid call. Pure function, unit tests with true and false positives (ordinary numbers and words must pass untouched).
Files: a new `features/overpay/redact.ts` (or next to where the paid route builds the prompt), the place that calls the model, tests. Not `features/agent/*` or `features/paywall/*` beyond one call site; ask the moderator if you need more.

## 3. SECURITY.md
A root `SECURITY.md`: one table, attack, what stops it, the test that proves it (real file and test name). At least: replayed payment, payment for another call (memo), underpayment, expired call, other network, serving one payment twice, text swapped after payment, agent paying an origin not allowed, agent over its cap, leaked viewing key. Only rows a test really covers; list gaps honestly under the table. Link to `docs/threat-model.md`.

## Checks
`npm run typecheck`, `npm test`, `.orchestra/check.sh`; e2e if a page changes. Report with real output on `status/api`.

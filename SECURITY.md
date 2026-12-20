# Security

Each row is an attack on Zatoll, what stops it, and the test that proves it. Test files are under `web/tests/unit/`; run them with `npm test` from `web/`. Who holds what, and what a stolen key reveals, is in [docs/threat-model.md](docs/threat-model.md).

| Attack | What stops it | Test that proves it |
| --- | --- | --- |
| Replayed payment: an old transaction is shown again for a new call | Every call gets a fresh address, and payments far older than the call are ignored | `payments-match.test.ts`: "ignores zero outputs, other addresses and payments far older than the call" |
| Payment meant for another call | The server counts only payments to this call's own address; the audit also needs the memo `z402:<call id>` | `payments-match.test.ts`: "ignores zero outputs, other addresses and payments far older than the call"; `audit.test.ts`: "fails when the chain has %s" (our memo, another memo) |
| Underpayment | The call stays unpaid and the 402 shows the missing zatoshi; a second payment can complete it | `paywall.test.ts`: "402: retry before paying, and underpaid shows the missing zatoshi"; `payments-match.test.ts`: "underpaid: in the mempool, mined, and after the expiry", "a second payment completes an underpaid call" |
| Expired call | Nothing seen by the expiry gives 410; a payment that comes late is still counted, so the payer loses nothing | `paywall.test.ts`: "410: expired with nothing seen"; `payments-match.test.ts`: "expired: nothing after the expiry", "late: a first payment after the expiry still counts" |
| Other network: a mainnet header or address on testnet | The X-PAYMENT network must match, and only unified addresses of the configured network are accepted | `paywall.test.ts`: "400: empty text, non-JSON body, malformed or wrong-network X-PAYMENT"; `zcash.test.ts`: "accepts only unified addresses on the configured network"; `official-vectors.test.ts`: "vector %i is a mainnet unified address" |
| One payment served twice | The handler runs once per call, retries get the stored result, and the store keeps the first result | `paywall.test.ts`: "200: paid at 0-conf runs the handler once; a second retry gets the stored result", "200: two concurrent retries run the handler once and get the same result"; `payments-calls.test.ts`: "keeps the first result, also when two retries race" |
| Text swapped after payment | The call stores a keyed hash of the body; a different body gives 409 | `paywall.test.ts`: "409: body differs from the one the call was issued for", "stores a keyed hash: the same body maps to one call, a plain SHA-256 of the text does not match" |
| Agent told to pay an origin that is not allowed | The agent pays only allowed origins, also after a redirect or a link in a paid answer | `mcp-safety.test.ts`: "another origin that an allowed and paid answer points to", "another origin that an allowed one redirects to" |
| Agent asked to pay again, at another address, for a call it paid | The agent remembers paid call ids and never pays one twice | `mcp-safety.test.ts`: "a call it already paid, when the API asks again with another address"; `paying-fetch.test.ts`: "never pays twice for one call id" |
| Agent over its cap | The operator's per-call limit holds whatever the model asks for, and the session budget holds under concurrent calls | `mcp-safety.test.ts`: "a price over the operator's limit, whatever the model asks for"; `mcp-pay.test.ts`: "lets max_zat lower the operator's limit and never raise it", "holds the session budget under concurrent calls" |
| A secret pasted into a paid text reaches the model | Keys, tokens, cards (Luhn), IBANs (mod 97), emails and seed or spending material are masked first; the caller learns only how many | `redact.test.ts`: "masks %s", "keeps %s"; `redact-routes.test.ts`: "%s sends masked text and reports the count only" |
| A receipt link republishes what the viewing key protects | The public view drops the address, memo, txids and block height | `payments-calls.test.ts`: "toPublic also drops the address, memo, txids and block height" |
| Flood of challenges from one IP, or a forged `x-forwarded-for` | 10 calls a minute per IP, keyed on the last proxy entry | `paywall.test.ts`: "429: more than 10 challenges per minute from one IP", "429: a forged first x-forwarded-for entry does not get a new limit" |

## Gaps

- **Leaked viewing key.** No test covers it. A gitleaks rule (`zcash-viewing-key` in `.gitleaks.toml`) runs in the pre-commit hook and in CI, so a key in the repo stops a commit. If the key leaks some other way, whoever has it reads every payment to the server's wallet; [docs/threat-model.md](docs/threat-model.md) says what it reveals. Nothing in code can take that back.
- **A double spend at 0 confirmations** on testnet: the call is served, and the receipt later says the payment is gone. The seller loses one call; no test fakes a mempool double spend against zecd.
- **The redactor is a pattern list.** It catches the formats in its tests, not every secret. A secret in a format it does not know reaches the model. A txid and a raw private key look the same, 64 hex digits: one is left alone only when the words right before it call it a transaction, block or hash, so a key that the text calls a txid also passes.
- **The address check reads the prefix only.** Checksums are left to zecd when an address is used.
- **A dishonest seller** who takes the payment and returns nothing. The payer has no on-chain protection.
- **No outside review.** Nobody outside the team has audited Zatoll.

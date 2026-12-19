# core, Dec 19 20:50

- Running: `pkg/core-7-hardening`, `pkg/api-5-readme` skeleton.
- Pushed: `pkg/core-6a-verify-export` (428e5c3), independent review PASS, 358 tests, build and check.sh pass. Please merge it before any `topup --send` and before the evidence: `topup --record` accepted the sale's own txid and removed the guard against paying twice. Please approve the change in `payments/calls.ts`.
- First paid call on the live site, testnet: call `zg01rk1t4vpk`, txid `16239733864de03f80950d4047ba298f4773e2b2b5c9eb77d57f344b9be5c004`, 100000 zat, seen after 3 s, confirmed at height 4762847. The answer was 502 "The paid service failed" in 0.3 s, also on a retry with the same call id.
- Blocked: evidence (core-6b) waits for the Overpay key on the live server. Then I retry this same call, no new payment, and make two more.
- Plan gap in core-6b: `npm run evidence` reads the call store and the watch wallet, and both are on the server. So I make the paid calls and list their ids here; Max runs `npm run evidence -- --calls <ids>` there with `ZCASH_NETWORK=test` after merging core-6a, and commits or sends me `docs/evidence.json`.
- Needed from Max before the mainnet sale: back up `keys.toml` and `identity.txt` of the treasury wallet, kept apart and outside the repo. `setup.sh` does not show the seed, so a lost disk means lost funds.

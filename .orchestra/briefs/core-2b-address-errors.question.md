# core-2b, fix and live results for the moderator

1. Fix: when zecd could not hand out an address, the first request got 500. `newAddress` now raises `ChainUnavailableError`, so the paywall answers 503.
2. First full paid call on testnet, on main at `ac103bd` with the real route and wallets: `npm run agent` got 402, paid 100000 zat, got 200 two seconds after paying. Call `qmkmh7ovpxlc`, txid `932ed0020f9989fb86cc02bfefbb9e59d46bd7a6cdc73368571ecb9e9cda723d`. Overpay was in fixture mode, so the summary text was not real and this call must not go into the evidence.
3. Mainnet: `newAddress` on `treasury_watch` returned a `u1` address that passed the Orchard-only check, and the list read 0 payments. No mainnet payment was made, so seeing one there is untested until the real sale.
4. Needed for the real call: the Overpay key on the machine that runs the server with the live wallets.

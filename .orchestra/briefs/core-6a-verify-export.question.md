# core-6a, notes for the moderator

1. `npm run evidence` now checks every call against our own wallet right before writing: the wallet is synced and lists the stored txid at the call's address with the stored height and total amount. If one call fails, nothing is written and the exit code is 1.
2. One run covers the network in `ZCASH_NETWORK` and replaces all entries of that network, so pass all its call ids in one `--calls`. Run once for testnet and once for mainnet, in any order. Top-ups are written by the mainnet run.
3. Entries of the other network stay from the existing file. They are checked again only on the public explorer (Level 1), not against the wallet. The wallet check for them is the one from their own run, so do not edit `docs/evidence.json` by hand.
4. A call is refused when its stored result has no `overpayOrderId` or has the id of our fixture order. The live client always returns an order id. `EvidenceSchema` now also requires one for a call.
5. Decided by the lead: z402 matches by address, so a payment without our memo stays exportable. The entry states the memo that is on chain: `z402:<callId>` when any output to the call's address carries it, `null` when none of them has a memo, and the call is refused when there is only a different memo. The export prints a note for a null memo, and `--decrypt` says "no memo on chain".
6. Limit: `ChainClient` returns null both for a missing memo and for a memo that is not text, so a binary memo is also stated as null. Telling them apart needs a change in `src/lib/zcash`.
7. With a null memo `--decrypt` has no address or memo to go by. It shows that the transaction paid one of our addresses the stated amount, not which call it was for.

# core-6a, notes for the moderator

1. `npm run evidence` now checks every call against our own wallet right before writing: the wallet is synced and lists the stored txid at the call's address with the stored height, total amount and memo. If one call fails, nothing is written and the exit code is 1.
2. One run covers the network in `ZCASH_NETWORK` and replaces all entries of that network, so pass all its call ids in one `--calls`. Run once for testnet and once for mainnet, in any order. Top-ups are written by the mainnet run.
3. Entries of the other network stay from the existing file. They are checked again only on the public explorer (Level 1), not against the wallet. The wallet check for them is the one from their own run, so do not edit `docs/evidence.json` by hand.
4. A call is refused when its stored result has no `overpayOrderId` or has the id of our fixture order. The live client always returns an order id. `EvidenceSchema` now also requires one for a call.
5. To decide: a payment without our memo on chain is refused, because the entry would state a memo that is not there. If the wallet that pays the mainnet sale drops the memo (S2 is still open), that sale cannot be exported. Test the wallet first, or tell us to allow a null memo.

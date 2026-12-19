# core-6, notes for the moderator

1. The code can be merged now. `docs/evidence.json` and `docs/audit-decrypt.txt` come on a second branch, `pkg/core-6b-evidence`, after the first calls with a real Overpay answer. Until then `npm run audit:payments` says the evidence file is missing and exits 1.
2. Tried live on the test call `qmkmh7ovpxlc`: export, Level 1 and `--decrypt` passed. With a wrong amount Level 2 failed and exited 1. That evidence was deleted, because the call had a fixture summary.
3. Level 1 asks a public explorer, api.testnet.zecblock.com and api.zecblock.com, with no key. It shows that a txid is mined at the stated height. It does not show the amount, that the transaction is shielded, or that it belongs to z402, and the output says so. The README should not claim more.
4. `--decrypt` covers testnet calls. Mainnet entries and top-ups print "not decrypted here" and are counted apart, never as a pass.
5. `Topup` has no height, so the export reads it from the explorer. For top-ups Level 1 is therefore not independent of the export.
6. No longer true, see `core-6a-verify-export.question.md`: an export now covers one network, the one in `ZCASH_NETWORK`.

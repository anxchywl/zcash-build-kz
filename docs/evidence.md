# Payment evidence

This page is the readable view of `docs/evidence.json`, which lists only payments our own team made. We publish them on purpose. Payments by anyone else are never listed.

**TODO(evidence):** `docs/evidence.json` does not exist yet, so this page has no entries. Do not add a row that is not in that file.

## How to check

From `web/`, with no key and no daemon:

```bash
npm run audit:payments
```

This is Level 1. It asks a public explorer, zecblock.com, about each txid. It shows only that the txid is mined at the stated height. It does not show the amount, that the transaction is shielded, or that it belongs to z402. For a top-up, the stated height came from the same explorer, so Level 1 is not an independent check of it.

Level 2 compares the amount and memo of each testnet call with what our viewing key decrypts. Only we can run it, because the key is never published. It skips mainnet payments and top-ups and says so.

## Testnet calls

Testnet coins have no value.

| Txid and explorer link | Height | Amount | Call id | Seen after | Overpay order | Date |
|---|---|---|---|---|---|---|

**TODO(evidence):** one row per entry with `kind` `call` and `network` `test`.

"Seen after" counts from the moment the 402 was issued to the moment the server first saw the payment, so it includes the time the payer took to pay.

## Mainnet sale and top-up

Real ZEC, in tiny amounts.

| Kind | Txid and explorer link | Height | Amount | Call id | Overpay order | Date |
|---|---|---|---|---|---|---|

**TODO(sale):** one row for the paid call and one for the top-up it funded. Neither has happened yet.

## Decrypted with our own viewing key

**TODO(decrypt):** the output of Level 2, copied from `docs/audit-decrypt.txt`. The key itself is never published, so a reader has to take this part on trust.

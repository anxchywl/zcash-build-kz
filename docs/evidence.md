# Payment evidence

This page is the readable view of `docs/evidence.json`, which lists only payments our own team made. We publish them on purpose. Payments by anyone else are never listed.

## How to check

From `web/`, with no key and no daemon:

```bash
npm run audit:payments
```

This is Level 1. It asks a public explorer, zecblock.com, about each txid. It shows that the txid is mined at the stated height, and how many transparent inputs and outputs and shielded actions the transaction has. All nine transactions on this page, seven testnet calls, the mainnet sale and its top-up, have no transparent input or output, and each uses one shielded pool, so they are fully shielded. It does not show the amount or that the transaction belongs to Zatoll. For a top-up, the stated height came from the same explorer, so Level 1 is not an independent check of it.

Level 2 compares the amount and memo of each testnet call with what our viewing key decrypts. Only we can run it, because the key is never published. It skips mainnet payments and top-ups and says so.

## Testnet calls

Testnet coins have no value.

| Txid and explorer link | Height | Amount | Call id | Seen after | Overpay order | Served at |
|---|---|---|---|---|---|---|
| [`16239733864de03f80950d4047ba298f4773e2b2b5c9eb77d57f344b9be5c004`](https://api.testnet.zecblock.com/v1/transactions/16239733864de03f80950d4047ba298f4773e2b2b5c9eb77d57f344b9be5c004) | 4762847 | 100000 zat (0.001 TAZ) | `zg01rk1t4vpk` | 3 s | `18544f92-f2b4-43a3-b0fe-df6f51bd5dae` | 2026-12-19 15:48 UTC |
| [`4232dc9088260a21d38e89f580d93c6481720fbb8f292e6de12def110693e2b5`](https://api.testnet.zecblock.com/v1/transactions/4232dc9088260a21d38e89f580d93c6481720fbb8f292e6de12def110693e2b5) | 4762873 | 100000 zat (0.001 TAZ) | `58det2xqj7in` | 2 s | `b0cd2298-e00d-4d09-a24d-ae98b8768fb3` | 2026-12-19 15:48 UTC |
| [`0517524609a1d83a48e6cc63ec22b12006dfdb3bcc098538161c0542b5280dee`](https://api.testnet.zecblock.com/v1/transactions/0517524609a1d83a48e6cc63ec22b12006dfdb3bcc098538161c0542b5280dee) | 4762873 | 100000 zat (0.001 TAZ) | `jw72ntg3mg5b` | 2 s | `01c8bec2-a493-4f59-b01d-5abf047459b1` | 2026-12-19 15:48 UTC |
| [`9fd89dca867215a7dbe0376c414908bfbba76ea860fc42b1bd09fd1e18d76834`](https://api.testnet.zecblock.com/v1/transactions/9fd89dca867215a7dbe0376c414908bfbba76ea860fc42b1bd09fd1e18d76834) | 4763003 | 100000 zat (0.001 TAZ) | `l14dhho1bfbd` | 20 s | `66f1efd3-0bd5-4459-b3d6-38168560b9c9` | 2026-12-19 16:41 UTC |
| [`fea068c6a5540c29566221f50f2bc83afc9058a160ae9cb5266d15c216929cef`](https://api.testnet.zecblock.com/v1/transactions/fea068c6a5540c29566221f50f2bc83afc9058a160ae9cb5266d15c216929cef) | 4763012 | 100000 zat (0.001 TAZ) | `fznxrgnvs5dh` | 3 s | `d98f32f8-e131-4bee-b018-962db49d77a3` | 2026-12-19 16:48 UTC |
| [`19a0187c0250a73b6815de56c4c4354a50e0bef965493bc0ae6f3d0784689d85`](https://api.testnet.zecblock.com/v1/transactions/19a0187c0250a73b6815de56c4c4354a50e0bef965493bc0ae6f3d0784689d85) | 4763430 | 100000 zat (0.001 TAZ) | `a5tdeap75g2c` | 2 s | `c2dd7c32-9f05-40bd-8022-9d8830d3c422` | 2026-12-19 19:50 UTC |

The first three calls were paid by `npm run agent`. The other three, `l14dhho1bfbd`, `fznxrgnvs5dh` and `a5tdeap75g2c`, were paid through our MCP server by a small test client, not by a language model.

The last call, `a5tdeap75g2c`, is a translation into Kazakh; the others are summaries. Overpay rejected every order for the OpenAI model we used until then, so the server answered 502 and kept the payment. About 7 minutes after the payment, with the server set to a DeepSeek model, the same call id got its translation with no second payment.

The first call was paid before the live server had its Overpay key, so the server answered 502 and kept the payment. The same call id was sent again later and got its summary with no second payment.

The run in the video, on December 20, 2026: `npm run agent` paid call `v3nclzlx1s9k` with [`0f1db47996357df6732d9f55d1e34c5e41efb287624fb9c8c9b6f2b29616d6c3`](https://api.testnet.zecblock.com/v1/transactions/0f1db47996357df6732d9f55d1e34c5e41efb287624fb9c8c9b6f2b29616d6c3), height 4765236, 100000 zat, and the server saw it 1 s after the 402. At that hour Overpay rejected every order, for every model we tried, so the call was paid but not served. The server kept the payment. At 20:36 UTC+5, after Overpay fixed its outage, the same call id was served with no second payment, so it is now in `evidence.json` and on /evidence.

"Seen after" counts from the moment the 402 was issued to the moment the server first saw the payment, so it includes the time the payer took to pay.

## Mainnet sale and top-up

Real ZEC, in tiny amounts.

| Kind | Txid and explorer link | Height | Amount | Call id | Overpay order | Date |
|---|---|---|---|---|---|---|
| Paid call | [`b26ceefb62eac111aa99e818cc136c32caea7102a6dc1e6079ec1bdf11856ffa`](https://api.zecblock.com/v1/transactions/b26ceefb62eac111aa99e818cc136c32caea7102a6dc1e6079ec1bdf11856ffa) | 3694120 | 300000 zat (0.003 ZEC) | `5b361raewyml` | `2760e41b-0e5f-43df-9d8b-0e07946df052` | 2026-12-19 18:45 UTC |
| Top-up | [`d9c8ea022629134e5aa1a54877b003d05b6323cab3eba79a00daf9e1479b184f`](https://api.zecblock.com/v1/transactions/d9c8ea022629134e5aa1a54877b003d05b6323cab3eba79a00daf9e1479b184f) | 3694142 | 290000 zat (0.0029 ZEC) | funded by `5b361raewyml` | none | 2026-12-19 18:54 UTC |

The payer of the call is on our team. The server saw the payment 639 seconds after the 402, when the 600 seconds of the call were over, and served it as a late payment. The first try to make the summary failed at the model provider, with nothing charged, and a retry got it. The amounts are our own statement: Level 1 cannot show them, and Level 2 skips mainnet.

## Decrypted with our own viewing key

This run is older than the call `a5tdeap75g2c`, so it lists five calls.

The output of `npm run audit:payments -- --decrypt`, run on our server and copied from [audit-decrypt.txt](audit-decrypt.txt). The key itself is never published, so a reader has to take this part on trust.

```text
call   test  16239733864d  height 4762847  zg01rk1t4vpk  level 1: pass, mined at this height, confirmations 324, fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions  level 2: pass, amount 100000 zat and memo z402:zg01rk1t4vpk match
call   test  4232dc908826  height 4762873  58det2xqj7in  level 1: pass, mined at this height, confirmations 298, fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions  level 2: pass, amount 100000 zat and memo z402:58det2xqj7in match
call   test  0517524609a1  height 4762873  jw72ntg3mg5b  level 1: pass, mined at this height, confirmations 298, fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions  level 2: pass, amount 100000 zat and memo z402:jw72ntg3mg5b match
call   test  9fd89dca8672  height 4763003  l14dhho1bfbd  level 1: pass, mined at this height, confirmations 168, fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions  level 2: pass, amount 100000 zat and memo z402:l14dhho1bfbd match
call   test  fea068c6a554  height 4763012  fznxrgnvs5dh  level 1: pass, mined at this height, confirmations 159, fully shielded: 0 transparent inputs, 0 transparent outputs, 2 shielded actions  level 2: pass, amount 100000 zat and memo z402:fznxrgnvs5dh match
level 1: 5 of 5 entries are mined at the stated height, as reported by api.testnet.zecblock.com
level 1: 5 of 5 are fully shielded, in one pool with no transparent input or output, as reported by the same explorer
level 1 does not show the amount or that a transaction belongs to Zatoll
level 2: 5 of 5 testnet calls have the stated amount and memo, read with our viewing key
result: every check that ran passed
```

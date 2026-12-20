# Testing

Back to the [README](../README.md#testing).

From `web/`:

```bash
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm test` ends with all tests passed. `npm run typecheck` prints no errors. `npm run build` ends with the route table. `npm run test:e2e` runs the screens at desktop width and 375 px, in fixture mode, on port 3100. The ZIP-321 and address code is also tested against 83 official Zcash test vectors, listed with their source in [web/fixtures/vectors/](../web/fixtures/vectors/README.md).

## Check the real payments

`docs/evidence.json` lists payments our team made itself: seven paid testnet calls, three of them through our MCP server by a test client, not a language model, and [one sale on mainnet](../README.md#the-real-sale) with the top-up it funded. A real model answered every call, through Overpay. [docs/evidence.md](evidence.md) is the same list for reading. To check it, with network access but no key or daemon, from `web/`:

```bash
npm run audit:payments
```

The command ends with `result: every check that ran passed`. It exits with 1 when an entry fails or the explorer cannot be reached. There are two levels, and they prove different things:

| | Level 1, the default | Level 2, `--decrypt` |
|---|---|---|
| Who can run it | anyone, with no key and no daemon | only us, because it needs our viewing key |
| What it asks | a public explorer, zecblock.com | our own watch-only wallet |
| What it shows | the txid is mined at the stated height, and whether the transaction is fully shielded: one shielded pool, no transparent input or output | the testnet payment has the stated amount and memo |
| What it does not show | the amount, or that the transaction belongs to Zatoll | anything about mainnet payments and top-ups, which it skips |

We do not publish a viewing key, in this repository or outside it. It would reveal every payment to that wallet, not only the ones in the list. The same split works for an accountant or an auditor: give them the viewing key of the receiving wallet and they can run Level 2 themselves and see every paid call, amount and memo, with no way to spend. The key never needs to reach the web server's users or Overpay.

## The pages to open

After `npm run dev` in fixture mode:
- [/](http://localhost:3000/): what Zatoll is, on one page.
- [/try](http://localhost:3000/try): pay as a person, by QR. In fixture mode the payment appears by itself after about 4 seconds. Do not pay this QR.
- [/dashboard](http://localhost:3000/dashboard): the operator view, with five made-up calls next to your own. In fixture mode it and `/api/calls` are open without a token; with `CHAIN_SOURCE=zecd` they need `OPERATOR_TOKEN`.
- [/calls/fx0000000001](http://localhost:3000/calls/fx0000000001): a public receipt. A real served one on the live site: [/calls/fznxrgnvs5dh](https://z402.anxchywl.dev/calls/fznxrgnvs5dh).

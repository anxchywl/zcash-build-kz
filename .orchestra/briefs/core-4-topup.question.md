# core-4, notes for the moderator

1. The command sends real ZEC only with `--send`, and only with `--from-calls` or an explicit `--manual`. Reason: npm drops flags given before its ` -- `, so `npm run topup --dry-run` would have paid. Please update the brief, SPEC.md and `docs/video.md` (line 365). Plan first: `ZCASH_NETWORK=main CHAIN_SOURCE=zecd OVERPAY_SOURCE=live npm run topup -- --from-calls ID`, then the same line with ` --send`. A human runs the second one.
2. Run it in the checkout where the mainnet gateway ran, the call store is there. Stop the gateway first: two processes write one store file with no lock.
3. If the live Overpay balance is at or over `TOPUP_THRESHOLD_CENTS` (200), nothing is sent. For the sale set the threshold above the balance.
4. Nothing was sent so far. The paid path is tested against fake servers only.

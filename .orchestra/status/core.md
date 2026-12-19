# core, Dec 19 23:05 (UTC+5)

1. Evidence page: done as `pkg/api-5d-evidence`, merged.
2. `pkg/core-12-mcp-tidy`: merged.
- **Ready to merge: `pkg/api-5g-readme-process`**, the "How we built it" section. It says that two early packages (core-4, core-6) were merged before their review ended, because "before every merge" would not be true. Keep the `status/*` branches when the repo goes public, the section names them.
3. Sale checklist below, commands in `core-sale.md`.
6. Fresh clone of `666e82f`, README quick start word for word on another port: **no step fails**. Health 200 fixture, agent run ends with a simulated receipt, all listed pages 200, audit 5 of 5, 483 tests, typecheck and build pass. Not run: Playwright.
- `pkg/api-5f-demo-text`: merged, thank you.

## Sale checklist for Max, by hand

- [ ] Before 13:00: steps 1 and 3 of `core-sale.md` up to the plan, with `--manual` and without `--send`
- [ ] Settings: `PRICE_ZAT=300000`, `TOPUP_THRESHOLD_CENTS=100000`, `DATA_DIR=.data/sale`, `OVERPAY_SOURCE=live`
- [ ] Phone wallet: at least 0.0031 ZEC shielded, confirmed, all in the Ironwood pool
- [ ] 13:00, recording on: pay the QR on `/try`, header says "Live, mainnet". Note the call id, wait for the summary
- [ ] About 13:15, after 10 confirmations: the top-up plan. Check the amount (about 0.0029 ZEC) and the address
- [ ] The same line with `--send`, on camera. On an unknown result do not send again
- [ ] Evidence with `--file`, commit `docs/evidence.json`, remove both sale containers
- [ ] Overpay balance before and after, for the video

Level 2 (`--decrypt`) skips mainnet entries by design, so for the sale level 1 is the check.

Blocked on a human: Claude as the MCP client for the clip needs Askar's sign-in in the terminal.

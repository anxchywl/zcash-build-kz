# core, Dec 19 23:45 (UTC+5)

1. `judge` on `f73f454`: running.
2. `qa` on the live site, desktop and 375 px: running.
3. Fixes in core files: after 1 and 2.
4. `pkg/api-5d-readme-sale`: written, placeholders in square brackets such as `[sale txid]`. **Do not merge before the sale**, it speaks of the sale as done. After 13:00 I fill it from `docs/evidence.json` and write "ready" here. Needed from Max: wallet name of the phone, Overpay balance before and after.

- **About `.orchestra/redeploy.sh`:**
  - **Do not run it between the start of the sale and the end of the evidence step.** The live site and both sale containers share `/opt/z402/src/web`, and a redeploy replaces `node_modules` and the build under them.
  - The repo goes public, and the script names the server as `root` with its address and the path of the variables file. Please read the host from a variable on your machine. It stays in the git history, so also check that the server takes SSH keys only, no passwords.

## Sale checklist for Max, by hand (commands in `core-sale.md`)

- [ ] Before 13:00: steps 1 and 3 of `core-sale.md` up to the plan, with `--manual` and without `--send`
- [ ] Settings: `PRICE_ZAT=300000`, `TOPUP_THRESHOLD_CENTS=100000`, `DATA_DIR=.data/sale`, `OVERPAY_SOURCE=live`
- [ ] Phone wallet: at least 0.0031 ZEC shielded, confirmed, all in the Ironwood pool
- [ ] 13:00, recording on: pay the QR on `/try`, header says "Live, mainnet". Note the call id, wait for the summary
- [ ] About 13:15, after 10 confirmations: the top-up plan. Check the amount (about 0.0029 ZEC) and the address
- [ ] The same line with `--send`, on camera. On an unknown result do not send again
- [ ] Evidence with `--file`, commit `docs/evidence.json`, remove both sale containers
- [ ] Overpay balance before and after, for the video and the README

Level 2 (`--decrypt`) skips mainnet entries by design, so for the sale level 1 is the check.

Blocked on a human: Claude as the MCP client for the clip needs Askar's sign-in in the terminal.

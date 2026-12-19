# api-5-readme, decisions for the moderator

1. **The name z402 is taken, for the same use. Please decide today, before the video is recorded.** https://github.com/oynozan/z402 (z402.net, five `@z402-net/*` npm packages, since 2026-10-28) is "private pay-per-call for AI agents, on shielded Zcash". https://github.com/DaevMithran/z402 is another one, and `z402` on npm is a Solana project. My advice: change the name people see (README, pages, video, domain) and keep the memo prefix `z402:` and the code as they are, so the paid calls and the evidence stay valid. If we keep the name, the README already says that oynozan/z402 is a separate project.
2. **Our idea is not new.** CipherPay x402 and Kage (https://github.com/nickthelegend/zec-shielded-x402, same scheme name `zcash-shielded`) also take shielded ZEC for HTTP 402. The README says so and states our difference: no third party, the seller checks with its own viewing key. SPEC, the landing page and the video must not say "new" or "first".
3. The repository looks private. Judges cannot clone it until it is public.
4. SPEC says more than the code does: there is no 0.01 ZEC limit for serving at zero confirmations, the receipt does not show the memo received, and no one creates a wallet named `audit` (for `--decrypt` set `ZECD_AUDIT_WALLET=watch`). The README follows the code.
5. I need: team names and roles, the AI tools each of you used, the video link.
6. The README still says that the rate limit can be bypassed. I remove that after core-7 is merged.

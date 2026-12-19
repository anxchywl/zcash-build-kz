# core, Dec 20

- Live site after the redeploy: 2 of 55 checks of `/api/health` answered 503, before it was 11 of 55. The slowest answer took 8.8 s.
- **Fresh `judge` run on `68d75cd`: 76 of 100** (24, 20, 12, 12, 8). It expects +6 to +11 from the mainnet sale with the top-up and +4 from the video. The sale decides if we pass 80.
- Ready to merge: `pkg/api-5c-readme-judge`, README only. "From a shielded balance" in the first lines, MCP near the top, the team near the end.
- **Read before 13:00: `core-sale.md` in this folder**, the steps for the sale. With default settings the top-up would not run: the threshold is under the Overpay balance, and 0.001 ZEC is worth less than the 1 USD minimum.
- **For Max, cheapest points first:**
  1. The repo is private, so the clone command in the README answers 404. Please do not forget to make it public at the freeze.
  2. `docs/audit-decrypt.txt` is older than core-8 and says level 1 cannot show shielding, while the README says it can. Please rerun on the server: `npm run evidence -- --calls zg01rk1t4vpk,58det2xqj7in,jw72ntg3mg5b,l14dhho1bfbd,fznxrgnvs5dh`, with `--file` as in core-6c, then `audit:payments -- --decrypt`. The last two calls were paid over MCP. Commit both files, I update `docs/evidence.md`.
  3. Before the freeze, consider removing `docs/video.md` and the `*_PROMPT.md` files from the repo. The judge marked them as noise. Your call.
  4. `minConfirmations: 1` for mainnet in `app/api/summarize/route.ts` (api lane) would answer "unconfirmed payments are accepted". The price: a mainnet call waits about 75 s, also in the sale clip. I would keep 0 for 0.001 ZEC, the README already explains it. Your call.
- core-10 clean-ups (abort listener, test split): after the sale.
- Next: the mainnet sale, Sunday 13:00. Blocked: nothing.

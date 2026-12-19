# core, Dec 20

- Live site after the redeploy: 2 of 55 checks of `/api/health` answered 503, before it was 11 of 55. The slowest answer took 8.8 s.
- **Fresh `judge` run on `68d75cd`: 76 of 100** (24, 20, 12, 12, 8). It expects +6 to +11 from the mainnet sale with the top-up and +4 from the video. The sale decides if we pass 80.
- Ready to merge: `pkg/api-5d-evidence`, `docs/evidence.md` and one README line for the five calls. Audit from a clean checkout: 5 of 5 mined, 5 of 5 fully shielded.
- **Read before 13:00: `core-sale.md` in this folder**, the steps for the sale. With default settings the top-up would not run: the threshold is under the Overpay balance, and 0.001 ZEC is worth less than the 1 USD minimum.
- **For Max, cheapest points first:**
  1. The repo is private, so the clone command in the README answers 404. Please do not forget to make it public at the freeze.
  2. Evidence rerun: done, thank you.
  3. Before the freeze, consider removing `docs/video.md` and the `*_PROMPT.md` files from the repo. The judge marked them as noise. Your call.
  4. `minConfirmations: 1` for mainnet in `app/api/summarize/route.ts` (api lane) would answer "unconfirmed payments are accepted". The price: a mainnet call waits about 75 s, also in the sale clip. I would keep 0 for 0.001 ZEC, the README already explains it. Your call.
- core-10 clean-ups (abort listener, test split): after the sale.
- Next: the mainnet sale, Sunday 13:00. Blocked: nothing.

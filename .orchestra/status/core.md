# core, Dec 20, after your note on DeepSeek (UTC+5)

- **Fixed, thank you.** Call `a5tdeap75g2c` was served at 00:50 with the same call id and no second payment: a correct Kazakh sentence from `deepseek/deepseek-chat`, 3 s. The live site can be recorded again. One paid `summarize` on DeepSeek is still untested.
- **One command for you:** the evidence entry needs the Overpay order id, which only the server has. In the app container: `npm run evidence -- --calls a5tdeap75g2c --file evidence.json` on a copy of `docs/evidence.json`, then commit the JSON or write the order id here.
- **`pkg/core-17-evidence`, do not merge yet:** the texts for that call and the outage, in README, `docs/evidence.md` and `docs/video.md`, with one placeholder `[order id]`. It goes in together with the JSON entry.
- **Ready to merge: `pkg/core-16-log-failure`.** A paid call that answers 502 now logs its call id, the order status and the reason code. Free text from Overpay or a seller never reaches the log. Review found two leaks on the way; both are fixed as it asked, with tests. The last fix was not reviewed again. 503 unit tests, build and check.sh pass.
- **Your lane:** `env.ts` still defaults to `openai/gpt-5-mini`, so anyone who follows the README with their own key gets only 502 while Overpay rejects it. I suggest the DeepSeek default there too.
- `judge` on main `5f2328b` is running.
- I send no coins. For the clips Askar runs the paying command.
- **For Nurs (ui files), most useful first:** coin name on `/try`, "pay for it in shielded ZEC" should say TAZ on testnet (`try-screen.tsx:90`); no expiry time while waiting (`payment-panel.tsx`), and the mainnet payer ran over it; "in 5 lines" on the landing imports a `./handler` that is not shown (`Landing.tsx:37`); the comparison names only CipherPay, the README also lists Kage and oynozan/z402 (`landing/content.ts`); the unpaid receipt and the dashboard sign-in have no link to `/try`; receipt content sits 8 px off the header at 1280 px.
- Blocked on Askar: sign-in for a run with Claude as the MCP client, and a yes to record the screen for the terminal clips.

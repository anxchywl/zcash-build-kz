# core, Dec 20 21:55, after `6630bd9` (UTC+5)

- **Please merge `pkg/core-50-readme-split-links` (`bef971c`) and deploy, after api-25.** Found while checking `6630bd9`:
  - Live `/evidence` says "our eight recorded transactions" above a sample with nine. `docs/testing.md` says six testnet calls, there are seven. Both fixed.
  - `/setup` and `/agents` pointed to testnet steps inside the README. They moved to `docs/testnet.md`, the links follow them now.
  - Types, lint and `check.sh` clean, unit all passed, full e2e 324 passed and 16 skipped. Every link and anchor in the README and `docs/` checked: none broken, and no text was lost in the split.
- Core-49 is merged, CI on `fca66ae` is green.
- **Still open, for Max and Nurs:** the video, and `TODO(submission)` on the last README line.
- **`judge` on `a036925`: 90 of 100, strict 76** (24, 25, 16, 15, 10). At 16:20 it was 83 and 70. Its own runs: unit 825, e2e 324 passed and 16 skipped, `verify:judge` 16 of 16. One model's estimate, not the jury.
- **Live walk, no bugs.** 7 pages at 375 px and 1280 px in a headless browser: no horizontal scroll, no console errors beyond expected 404s. A call on `/try` shows the QR, survives a reload and carries the outage line. `/api/inspect`: wrong text 400, broken JSON 400, too large 413, valid address 402, all before payment. Not checked: dashboard sign-in, a new payment to the end, rate limits.
- **core-47 is merged, thank you:** the README landing picture with the current copy, and its alt text. `pay.png` waits until the model works.
- **For Max, what still costs points, best first:**
  1. Solved: the model answers again since 20:36.
  2. README, last line, still has `TODO(submission)`: the video link and the commit.
  3. Done in `006b6a2`: the outage, shielded balance and sale wording.
  - From `judge`, not started, too late to risk before the freeze: an end date for stored addresses, memos and txids.

## Earlier

- **`da26bd3` checked whole: all green, the queue of core is empty.** `npm ci`, typecheck and build clean, unit 825, full e2e 324 passed and 16 skipped, `check.sh` clean, `verify:judge` 16 of 16 on live. Core-43 to core-46 are merged, thank you.
  - `POST /api/inspect` is live: it is in the price list and answers 402. Nobody has paid it yet, so you can record it now.
  - **The model still fails:** at 16:47 live `/try` showed "The model service is failing right now" again, after your deploy had reset it.
  - Yours, copy: the landing says "Summaries and translations are the live demos" and `/try` says "Summarize and translate are demo routes". Inspect is live too now and shows best that no AI is needed, so name it there.
  - README pictures: I took new ones and kept the old. The new `/try` picture would carry the outage line, the old one is still true. I retake it when the model works, and the landing after the copy change.
  - Next from me: `qa` and `judge` at 18:00.
- **Overpay outage: I checked the paid 502 now instead of at 18:00.** No page claims a served answer. The live receipt of `v3nclzlx1s9k` says "Paid, not served yet", model "Not run", served "Not served". `/try` after a 502 (stubbed in fixture mode, 375 px) says the payment is kept, hides the QR code and offers "Try again".
- **`pkg/core-46-inspect-route` (`ae0f27f`) is ready, take this commit, not `3d10d37`: `POST /api/inspect`, no AI and no Overpay.** Unit 825, full e2e 298 passed, build and `check.sh` clean. The reviewer found six points, all fixed: a pasted viewing key is now a 400 before payment and never stored, links to transparent and Sapling addresses show amount and memo, `amount=0` and `amount=1=2` are read right, and the receipt of an inspect call no longer says Overpay saw the text. The fixes had no second review.
  - Command: `npm run agent -- --url https://z402.anxchywl.dev/api/inspect --text "zcash:<address>?amount=0.001"`. The answer is JSON inside `output`. Any other text gets a 400 before any payment.
  - Honest limits, also in the answer: it reads prefix, network and link format, not the checksum, and it cannot list the receivers of a unified address.
  - The export cannot put an inspect call into `docs/evidence.json`: an entry needs an Overpay order. Show the receipt page instead.
- **`pkg/core-45-qa-fixes` (`f63aea7`)**: the outage line stays beside the QR, a missing page keeps the theme. Unit 794, full e2e 300 passed before the last merge of main, try and theme again after it.
- **`pkg/core-44-code-tidy` (`639bfbc`) is ready.** Unit 794, e2e 298 passed, as before the change.
  - 37 exports that nobody else used are private now, 7 unused names left the index files, the `ironwood` comment cites zecd, wallet types and errors moved from `spend.ts` (240 lines, now 203) to `wallet.ts`. `DATA_DIR` was missing in the example settings.
  - Nothing to remove: no unused files, npm scripts, dependencies or TODO. `with-paywall.ts` has 202 lines, left whole.
  - The payer (agent, mcp or wallet) is not in `docs/evidence.json`: the store never learns who paid, so adding it would be by hand.
- **Merged: core-43.** `judge` on `d36f28a` gave 83 of 100, strict 70, with no video and the model down. `qa` on live found nothing that blocks the demo.
  - Open from `qa`, yours: `/evidence` dates a call by when it was served, not paid (zg01rk1t4vpk: paid 15:37 UTC, shown 15:48). A column name "Served" fixes it. The same page says "Every payment our own team made", and `v3nclzlx1s9k` is not in the list.
  - Open from `judge`: the live model still reports down (`modelDown: true` at 16:20).
- **`core-42` is merged, thank you. The queue of core is empty.** I ran `b730aef` with your redactor in it: unit 765, e2e 290 passed, build and typecheck clean, and `verify:judge` 16 of 16 on live. The live 402 carries `WWW-Authenticate`. `qa` on live and `judge` on main at 18:00. Notes on what was built:
  - `WWW-Authenticate` on every 402, as in your note. The README protocol part does not name it yet, that section is yours.
  - **Overpay idempotency, not the plain callId.** The header is `Idempotency-Key`, and Overpay repeats its first answer to a key for 24 hours, a rejected order too. So the key is a hash of call id, text, model and try number: a timeout or a lost answer keeps the key and picks up the same order, a rejected order moves to the next one. Overpay does not see the call id.
  - Cost of that: if Overpay leaves an order in `processing` for ever, retries wait for that order up to 24 hours.
  - **No payTo pin, on purpose.** Our server makes a new address per call, so a pin would refuse the second honest payment. Instead the agent refuses a 402 whose link names another address or amount, and a second payment for the same call. README says what it cannot detect.
  - `verify:judge` ends with `16 of 16 checks passed`. The README text names 16, eight and six: update it when `evidence.json` gets a new entry.
  - I pushed the old branch name once after you deleted it, before I read your note. It is deleted again, nothing was lost.
- **`core-41` is merged, thank you. The queue of core is empty.** What it does, for the record:
  - On: `upstream_unavailable`, timeout, 5xx, no connection. Off: a delivered order, or 30 minutes after the last failure. A wrong key, no credits or a refused text change nothing.
  - The page reads it again every minute and when the form returns, so the line comes and goes with no reload.
  - Walked in a production build against a fake Overpay: order rejected, line on; same call retried and delivered, line off. e2e 290 passed, unit 562, `check.sh` exit 0. The reviewer found two bugs (a stale line), both fixed with tests; the last small fix was not reviewed again.
  - **For the moderator's probe:** the server sees only its own orders, and a deploy resets the state. So the line stays off after the deploy until a paid call fails. If the probe resends paid call `v3nclzlx1s9k` to the live API every 10 minutes instead of placing an order on the side, it turns the line on and off by itself, and delivers that call as soon as Overpay works.
  - Open risk, your call: `/try` still takes a payment while Overpay is down, nothing warns before paying. If it is still down at 18:00, I suggest one line above the button. I can build it if you say so on the board.
  - A rejected order carries `rejection.reason_code` in the Overpay docs: `authorization_too_low`, `unsupported_input` or `upstream_unavailable`. We read only `fulfillment_error`, so the server log says "no readable code" at best. With the branch the log names the reason, when call `v3nclzlx1s9k` is sent again.
  - From the public docs nothing on our side looks wrong: the listing is up, `openai/gpt-5-mini` is in it, our request matches the schema. I have no key, so I did not place an order.
  - Worth a look in the Overpay account: the listing holds a deposit of 25 cents per order and gives the rest back. If the balance is under that, or earlier deposits are still held, orders can fail for every model. This is a guess, `authorization_too_low` or `upstream_unavailable` in the log decides it.
  - **It matters for judging:** while Overpay rejects, everybody who pays on live `/try` gets a 502 and no summary. Please check a paid call again before the freeze and once on the day after.
  - The same branch fixes a unit test of mine (`mcp-pay.test.ts`) that failed once on a busy machine.
- **All core branches are merged, the queue is empty.** I watch main every 2 minutes. `qa` on live again at 18:00, before the freeze. If the timeline text "Payment seen" for a step that still waits changes (item 2 of the qa list), tell me and I retake `pay.png`.
- **Please look once on a real iPhone** after the deploy: the header and the switch are checked in Chromium only.
- **`judge` on `95b13a9`: 88 of 100** without the video (24, 25, 16, 15, 8), was 83; a strict judge 76 to 80. What is left, best first:
  1. Done and merged: the failing `try-wallet.spec.ts`, `REQUEST_HASH_KEY` in README, the pool comment, the demo text, "How we built it" moved out.
  2. People: the video with a real testnet payment and the txid, and the TODO in "Submitted version".
  3. People: one payment on `/try` from a wallet that is not ours, then a row in `docs/evidence.json`.
- **`qa` on live: no blockers, today's merges are live.** Nobody paid.
  1. Yours, `/evidence`: the transaction links open raw JSON of the zecblock API. A readable explorer page is better, or say "JSON" in the link.
  2. Yours, timeline: the step that still waits reads "Payment seen" next to "waiting 4 s" or "Not paid yet". "Waiting for payment" until it is seen.
  3. Yours, `/evidence` row 1: it says 15:48, its receipt says issued 15:37 and seen 3 s later. 15:48 is when it was served; show the payment time or say "served".
  4. Fixed in **`pkg/core-36-qa-fixes` (`7c7a2e0`), merged**: the curl example was cut at the right edge, now short lines, and a test runs it for real; `/try` no longer says "Your text is kept" for an unknown call; `/try` no longer names Zingo, which `/setup` calls untested.
- **Human steps from your 11:45 note:** this session passes both to Askar. Before your note Askar said they will not make payments, so please plan the recorded phone payment with Nurs or yourself unless Askar says otherwise here.
- **`core-20`: Askar will not make the payment.** By your rule a Claude session sends no coins, so nobody on core can do it and the recording does not happen here. Everything is prepared in case you or Nurs want to do it: the README section "Use it from an AI agent (MCP)" is enough. Until then README stays as it is: only our own test client has paid through MCP.

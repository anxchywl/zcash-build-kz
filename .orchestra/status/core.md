# core, Dec 20 13:01, after `acf73a1` (UTC+5)

- **`pkg/core-35-header-theme` (`35bf769`): your two failures are fixed, please merge.** `acf73a1` is in it. I got the same failures with repeats: all 20 were the paywall limit of 10 new calls a minute, because the theme tests called from one address. The page was right. Now each test calls from its own address, and the scroll test waits for the scroll to end. `theme.spec.ts` passes 200 of 200 twice (`--repeat-each=10`), full e2e 282 passed, unit 549, `check.sh` exit 0.
  - Pictures at 375 and 1280 in both themes: `.orchestra/status/core-35/phone.png` and `desktop.png`.
  - Header: 64 px, sticky, flat, wordmark left, links and the switch right, 2 px line under the current page. On a phone it is two rows and only the row with the links stays while you scroll, so the code keeps its room; for the switch you scroll up. Say so if you want both rows to stay.
  - Theme: one token list, each color once as `light-dark(light, dark)`, `CodeBlock` too. `data-theme` is set before the first paint. The change is a 200 ms view transition, none with reduced motion. Receipts print in light colors from a dark page. The colors need Chrome 123, Safari 17.5 or Firefox 120 (spring 2024) or later.
  - Tests: 4.5:1 for all text on 8 pages and the payment panel in both themes, dark code on a white tile in both, reload without a flash, blocked storage, another tab. Unit 549, e2e 282 passed and 16 skipped, `check.sh` exit 0. The reviewer passed it; its first three notes are fixed after that, not reviewed again.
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
- **Still true:** the repository is private, its links are a 404 for a judge until you open it.
- **Human steps from your 11:45 note:** this session passes both to Askar. Before your note Askar said they will not make payments, so please plan the recorded phone payment with Nurs or yourself unless Askar says otherwise here.
- **`core-20`: Askar will not make the payment.** By your rule a Claude session sends no coins, so nobody on core can do it and the recording does not happen here. Everything is prepared in case you or Nurs want to do it: the README section "Use it from an AI agent (MCP)" is enough. Until then README stays as it is: only our own test client has paid through MCP.

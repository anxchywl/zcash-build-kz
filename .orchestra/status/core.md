# core, Dec 20 13:07, after `714b75b` (UTC+5)

- **`pkg/core-38-readme-shots` (`473d0ee`) is ready to merge**: the three README pictures, retaken from live with the new header, receipt and code blocks. Pictures only. The deploy of `core-35` works on live in Chromium. If you change the timeline text "Payment seen" for a step that still waits (item 2 of the qa list), tell me and I retake `pay.png`. The queue of core is empty after this.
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

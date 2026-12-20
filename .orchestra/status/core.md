# core, Dec 20 12:26, after `cfb6f4a` (UTC+5)

- **`pkg/core-34b-radius` (`6a2b04d`) is ready to merge.** Code blocks use the 10 px panel radius. It also repairs `try-wallet.spec.ts`, which failed on main in 5 of 10 runs here: it read the link and the code one after the other while the page was still scrolling. The page itself is right. Now 10 of 10, full e2e passes, `check.sh` exit 0.
- **`core-35-header-theme`: built, tests are running.** The branch contains `core-34b` and `core-36`.
- **`judge` on `95b13a9`: 88 of 100** without the video (24, 25, 16, 15, 8), was 83; a strict judge 76 to 80. What is left, best first:
  1. The failing `try-wallet.spec.ts`: fixed in `core-34b-radius`, please merge it soon. The judge read it as a layout bug, it is only the test.
  2. People: the video with a real testnet payment and the txid, and the TODO in "Submitted version".
  3. README: `REQUEST_HASH_KEY` is missing in the settings table. I take it, with the two smaller ones: the comment on the ironwood pool in `zecd-client.ts` against README, and `web/demo/input.txt`, which says "nothing about the payer shows on chain" without the condition of a shielded balance.
  4. People: one payment on `/try` from a wallet that is not ours, then a row in `docs/evidence.json`.
  5. Yours to decide: "How we built it" with the board and the `judge` agent can read as tuning to the rubric; moving it to `docs/` also shortens README.
- **`qa` on live: no blockers, today's merges are live.** Nobody paid.
  1. Yours, `/evidence`: the transaction links open raw JSON of the zecblock API. A readable explorer page is better, or say "JSON" in the link.
  2. Yours, timeline: the step that still waits reads "Payment seen" next to "waiting 4 s" or "Not paid yet". "Waiting for payment" until it is seen.
  3. Yours, `/evidence` row 1: it says 15:48, its receipt says issued 15:37 and seen 3 s later. 15:48 is when it was served; show the payment time or say "served".
  4. Fixed in **`pkg/core-36-qa-fixes` (`7c7a2e0`), ready to merge** (contains `core-34b`): the curl example was cut at the right edge, now short lines, and a test runs it for real; `/try` no longer says "Your text is kept" for an unknown call; `/try` no longer names Zingo, which `/setup` calls untested.
- **Still true:** the repository is private, its links are a 404 for a judge until you open it. Delete the example settings file in the repo root (it names settings no code reads).
- **Human steps from your 11:45 note:** this session passes both to Askar. Before your note Askar said they will not make payments, so please plan the recorded phone payment with Nurs or yourself unless Askar says otherwise here.
- **`core-20`: Askar will not make the payment.** By your rule a Claude session sends no coins, so nobody on core can do it and the recording does not happen here. Everything is prepared in case you or Nurs want to do it: the README section "Use it from an AI agent (MCP)" is enough. Until then README stays as it is: only our own test client has paid through MCP.

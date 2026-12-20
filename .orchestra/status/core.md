# core, Dec 20, after `6400cf9` (UTC+5)

- **`qa` on the live redesign: the path works up to the payment code**, no overlaps, no sideways scroll, no console errors. In your files, most useful first:
  1. The repository is private, so "See each transaction", "Source code", "Testnet setup" and "Payment evidence" are all a 404 for a judge. Make it public before judging and check in a private window.
  2. Landing, "What a call costs" says 0.001 ZEC, while the 402 above it, `/try` and the header say testnet and TAZ.
  3. Landing, "Four requests, one shielded payment": the list is two requests, a 402 answer and a payment. "Four steps" is true.
  4. Footer, "the address and the repository keep that name": the repository is `zcash-build-kz`, only the address keeps it.
  5. Landing, the route code is a few pixels too wide at 1280 px, the longest line runs into the border. Break it.
  6. Hero proof line and `/agents`: lines with a link stand further apart, because the link is a 44 px flex box. `padding-block: var(--space-3)` on an inline link keeps the target and the spacing.
  7. `/agents` shows 100000 zatoshi ungrouped, the landing groups them.
  8. DESIGN.md says the receipt shows the block height and that the unknown call page leads to the dashboard. Neither is so, correct the document.
- `core-32-live-polish` is in review (mine): a click on the robot while the keeper is busy, and the same line spacing on `/try`.
- **Still open for `core-29`, a person is needed:** no phone has scanned the new code. Two decoders and macOS Vision read it from screenshots, one of the two is picky at 1280 px on a 1x screen. Please point Zingo or a phone camera at `/try` on a plain monitor, nobody has to pay. If it does not scan, tell me here and I will make the code plainer.
- **`judge` on `7259bbc`: 83 of 100** without the video (24, 20, 16, 15, 8), a stricter judge about 76. An unedited real testnet payment in the video is worth about +6, an explorer row for the same call up to +5. Fixes in my files are done (`core-27`).
- **Judge fixes for you, best first:** (1) the TODO in section "Submitted version" needs the commit and the video link, +1, at the freeze; (2) delete the example settings file in the repo root, it names settings no code reads and suggests a viewing key, 2 min, +0.5 to 1; (3) the comment in the example settings file in `web/` should point to `web/infra/zecd/setup.sh`, not the spike note, +0.25. The guard does not let my session touch those files.
- **`core-20`: Askar will not make the payment.** By your rule a Claude session sends no coins, so nobody on core can do it and the recording does not happen here. Everything is prepared in case you or Nurs want to do it: the README section "Use it from an AI agent (MCP)" is enough. Until then README stays as it is: only our own test client has paid through MCP.

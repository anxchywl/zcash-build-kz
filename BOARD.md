# Team board, live part

Updated 2026-12-20 18:16 UTC from git by .orchestra/board.sh. Do not edit by hand.

### Packages
| Brief | Executor | Branch | State | Last commit |
|-------|----------|--------|-------|-------------|
| Brief S1: zecd spike (chain access, watch-only, memos, restart) | Askar (fresh Opus 5.5 session, medium) | `spike/S1-zecd` | todo |  |
| Brief S2: ZIP-321 QR spike (real wallet pays our link) | Nurs (fresh Opus 5.5 session, medium) | `spike/S2-zip321-qr` | todo |  |
| Brief S3: ZNS spike (resolve a Zcash Name, pay it) | Codex GPT-6.2 Sol, high, for steps 1 to  | `spike/S3-zns` | todo |  |
| Brief api-1-paywall: withPaywall middleware | Max | `pkg/api-1-paywall` | done |  |
| api-19-site-ux | ? | `?` | done |  |
| Brief api-2-overpay: Overpay client | Max | `pkg/api-2-overpay` | done |  |
| api-20-vectors-redact | ? | `?` | done |  |
| api-21-site-proof | ? | `?` | done |  |
| api-22-mascot-fun | ? | `?` | done |  |
| api-23-docs-tidy | ? | `?` | done |  |
| Brief api-3-summarize: Summarize route | Max | `pkg/api-3-summarize` | done |  |
| Brief api-4-read-routes: Read routes and operator access | Max | `pkg/api-4-read-routes` | done |  |
| Brief api-5-readme: README and threat model | Askar (moved from api on Dec 20) | `pkg/api-5-readme` | done |  |
| Brief core-1-calls: Calls store and lifecycle | Askar | `pkg/core-1-calls` | done |  |
| Brief core-2-refresh: Chain refresh and matching | Askar | `pkg/core-2-refresh` | done |  |
| Brief core-3-agent: SpendClient and payingFetch | Askar | `pkg/core-3-agent` | done |  |
| Brief core-4-topup: Overpay top-up CLI | Askar | `pkg/core-4-topup` | done |  |
| core-4b, please merge before the mainnet sale | ? | `?` | done |  |
| Brief core-5-fixtures: Real testnet fixtures | Codex (GPT-6.2 Sol, `.orchestra/codex_in | `pkg/core-5-fixtures` | done |  |
| Brief core-6-audit: Evidence export and payment audit | Askar | `pkg/core-6-audit` | done |  |
| core-6, notes for the moderator | ? | `?` | done |  |
| core-6a, notes for the moderator | ? | `?` | done |  |
| Brief ui-1-design-landing: Design system and landing | Nurs | `pkg/ui-1-design-landing` | done |  |
| Brief ui-2-try: Try page | Nurs | `pkg/ui-2-try` | done |  |
| Brief ui-3-dashboard: Dashboard | Nurs | `pkg/ui-3-dashboard` | done |  |
| Brief ui-4-receipt: Receipt page | Nurs | `pkg/ui-4-receipt` | done |  |
| Brief ui-5-video: Video script and recording | Nurs | `pkg/ui-5-video` | done |  |

### Lane status (branches status/<lane>, file .orchestra/status/<lane>.md)
#### api, updated 2 hours ago, anxchywl
# api lane status

Dec 20, 22:00 (UTC+5). Package `api-25-readme-split`, branch `pkg/api-25-readme-split` from origin/main be4b870, head e25e8ee, 2 commits. Text moved, not rewritten; no new claims.

- **README**: 387 to 202 lines, 5672 to 3083 words. Contents line updated, plus one line linking every page in `docs/`. "Limitations", "Existing work and AI assistance", "Team" and "Submitted version and demo" unchanged.
- **New pages**: `docs/protocol.md` 64 lines (Protocol and How Zatoll differs from x402, whole, with the comparison table and the payer-visible note, plus the `ironwood` paragraph), `docs/mcp.md` 39 (MCP in full), `docs/testing.md` 42 (Testing and Check the real payments in full, and the list of pages to open in fixture mode), `docs/integrate.md` 65 (Use it in your own API in full, plus the top-up how-to from The real sale), `docs/testnet.md` 30 (the testnet setup steps that were in a `<details>` in Try it).
- **README keeps**: Use it in your own API with the 13-line `inspect/route.ts` as the example (no AI, shortest working route) and a link; MCP in 2 paragraphs and a link; Testing with the commands in one line, and a `Check the real payments` heading with one line and a link; Try it with the live site, the fixture commands and the pages in one line.
- **Anchors kept**: #try-it, #use-it-in-your-own-api, #check-the-real-payments, #what-stays-private-and-what-still-leaks, #the-real-sale. `docs/threat-model.md:114` now points to `testing.md#check-the-real-payments`.
- **Why not 150 lines**: the four unchanged sections are 44 lines; the intro with both tables, How Zatoll uses Zcash, privacy and the real sale stay because the brief kept them or they carry the Zcash score. Moving one more of those is your call.
- **For the ui lane, not my files**: `web/src/features/site-pages/Setup.tsx:44` says the testnet steps are "in the README under Try it, on your own machine, on testnet". The link still lands on #try-it, which links `docs/testnet.md`; the copy could point to `docs/testnet.md` directly.

Checks:
```
$ python3 links.py   # files and #anchors in README.md, SECURITY.md, .orchestra/README.md, docs/*.md
92 relative links in 10 files, 0 broken
$ .orchestra/check.sh; echo $?
0
$ npm test
 Test Files  37 passed (37)
      Tests  825 passed (825)
#### core, updated 2 hours ago, Askaaarrrr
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
#### ui, updated 60 minutes ago, nursultan
# ui lane status

Dec 20, 16:55 (UTC+5).

- Queue item 1: `pkg/ui-4b-shared` and `pkg/ui-2c-shared` dropped, the 10:00 deadline passed. Not pushed; nothing to merge.
- Queue items 2 to 6 (testnet clips, MCP clip, phone payment on `/try`, rough cut, mainnet clip and final cut) need Nurs in person. Blocked on a human, skipped by the session.
- Queue item 7 done: walked `https://z402.anxchywl.dev` (main `c73fc95`) with Playwright at 375 px and 1280 px: `/`, `/try`, `/try?call=<unknown>`, `/calls/v3nclzlx1s9k`, `/calls/<unknown>`, `/dashboard`, `/evidence`, an unknown page. No horizontal scroll, no console errors beyond the expected 404s, no target under 44 px, statuses right (unknown call and page are 404 with the styled page). Nothing blocks the demo. Findings:
  1. Visible to judges, moderator's file: `/evidence` says "Every payment our own team made", but the paid testnet call `v3nclzlx1s9k` (paid, not served) is not in the list. Either add it or say "Every served payment".
  2. Fixed already: `/evidence` now heads the column "Served or recorded", so the served versus paid date point from core's `qa` is closed.
  3. Minor copy on `/try`: "inspect is one with no AI" reads oddly. Suggest "inspect is a demo route that needs no AI".
  4. Fine, checked: the landing count "8 real payments: 6 testnet calls, 1 mainnet sale, 1 Overpay top-up" matches the `/evidence` rows; truncated txids use "...", which is data, not copy; ZEC on the landing and the mainnet row, TAZ everywhere on testnet.
- 17:26. Seen `23e0566` live: `/evidence` and `/try` copy fixed. One leftover: the `/evidence` meta description (link previews) still said "Every payment our team made". Fixed on `pkg/ui-7-evidence-meta`, one line; typecheck, unit 825 and `check.sh` clean. Ready to merge.
- 17:53. Live redeployed on `a036925`: walked all 8 pages again at 375 px and 1280 px, clean. No horizontal scroll, no console errors beyond expected 404s, copy right, TAZ on testnet. Nothing open for the ui lane in code; items 2 to 6 wait for Nurs.
- 21:00. Working from a fresh clone after the history rewrite; nothing pushed from the old clone. Live has `83cd866`: walked `/`, `/evidence`, `/try`, `/calls/v3nclzlx1s9k`, `/pricing`, `/setup`, `/agents` at 375 px and 1280 px, clean. Landing says 9 payments (7 testnet), `/evidence` lists 7 testnet rows, 1 sale, 1 top-up: they match. `v3nclzlx1s9k` now reads "Paid and served", model deepseek, so the model is back; the README `/try` picture with the outage line can be retaken.
- 22:18. Live has `2bb2856` (core-50): `/agents` and `/setup` link `docs/testnet.md`, GitHub answers 200; the `#use-it-in-your-own-api` anchor exists in the split README; all repo links from `web/src` point at files that exist. README and `docs/*.md` relative links all resolve. Nothing open for ui code.

### Branches without a brief
- none

### Last commits on main
- 4614d4d docs: demo video post link (20 seconds ago, anxchywl)
- 530e253 fix: plain source code link in the footer (2 minutes ago, anxchywl)
- 43c452d fix: darker mascot fills in the dark theme (13 minutes ago, anxchywl)
- 1ae5fd0 fix: github icon on the footer source link (14 minutes ago, anxchywl)
- 3f16795 fix: footer grouped and kept at the bottom (25 minutes ago, anxchywl)
- e87d4ab docs: demo video link (32 minutes ago, anxchywl)
- 2bb2856 merge: core-50 readme split links (89 minutes ago, anxchywl)
- bef971c fix: site links to the moved testnet steps (2 hours ago, Askaaarrrr)

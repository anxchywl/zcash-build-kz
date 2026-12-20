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
- 23:00. Live has the new footer (`530e253`): walked 10 pages at 375 px and 1280 px, clean: no horizontal scroll, no console errors beyond expected 404s, no target under 44 px. Footer sits at the bottom of a short page in the dark theme at 375 px. Video in README: 2:58, `t.me/zcashkz/595/1847`, the post answers 200 without a login.

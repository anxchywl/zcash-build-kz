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
```
A script confirmed every line of the old README (over 30 characters) is in the new README or a docs page, except the page list in Try it, now one line in README and in full in `docs/testing.md`.

## Earlier

Dec 20, 18:00 (UTC+5). `api-21-site-proof` follow-ups, branch `pkg/api-21-site-proof`, head 8e90657, 7 more commits after 434a504, all pushed, merges cleanly with main 8cd153c.

- **QA 1** (in the first fix commit): `/evidence` intro: "These are our own payments, published on purpose so anyone can check them on the chain. A normal receipt never shows the txid."
- **QA 2**: the "other network" answer now ends "It runs on zcash-testnet." (read from the price list, so a mainnet copy says mainnet). `refusals.spec.ts` updated.
- **QA 3**: column "Served or recorded" (the `at` field: served for calls, recorded for top-ups, per the schema), rows sorted by it, one line saying so. New e2e checks the order.
- **QA 4**: landing cost line: "the price of the demo summary route on this testnet site, 0.001 TAZ. Each route sets its own price: our mainnet sale ran at 300 000 zat, 0.003 ZEC, to cover its Overpay top-up".
- **QA 5**: `/agents` links "Run it or pay it" (`/setup`) beside the README.
- **Any API route**: under the hero, "Works with any API route, for example a search, a data feed, a file conversion, a scraper, or an image or model endpoint. Summaries and translations are the live demos. Use it in your own API." (README `#use-it-in-your-own-api`). Wrapper caption: "The wrapped handler can be anything your API does; this one counts words, with no AI." Headline and lead unchanged; `hero/*` untouched.
- **Found on the way**: main's README no longer has `#testnet-setup`, so `/agents` and `/setup` linked to nothing. Both now point to `#try-it`, where the testnet steps are.

Checks: `check.sh` exit 0, typecheck clean, `npm test` 770 passed, `E2E_PORT=3121 npm run test:e2e` 312 passed 16 skipped. UI: landing at 375 dark and 1280 light, `/evidence` at 375 dark, no sideways scroll; table order Testnet x5, Mainnet sale, Overpay top-up, Testnet.

Dec 20, 17:35 (UTC+5). **Dark palette** for `api-22-mascot-fun`: commit b3aa84f on `pkg/api-22-mascot-fun`, on top of the two mascot commits; merges cleanly with main aae84f8. Light theme unchanged (checked: hero fills, stroke and page bg read the old values).

- **Site tokens** (`src/app/globals.css`, dark side of each `light-dark()` only): exactly the DESIGN.md dark column, no value had to move. Contrast on bg / surface: text 14.3 / 13.2, muted 6.9 / 6.4, primary (links) 12.2 / 11.4, on-primary on stone 12.2, ok 8.3 / 7.7, danger 7.8 / 7.3, on-accent on gold 10.2. DESIGN.md says text 15.8:1; the real figure for #e6e1d8 on #141311 is 14.3:1, please correct the table.
- **Code blocks** (`components/ui/CodeBlock.module.css`, dark only, outside my brief as you asked): bar #242219, comment #a39d92, string #86b89c, key stone #d8d1c4, keyword #d9a98f; number #e8b65a kept. All 5.9:1 or more.
- **Mascots** (new `features/landing/hero/palette.module.css`): in dark the outline is #b3ac9f and 2.75 wide (3.5 in light); keeper coat #8a8377, cap and belt #6b655b, shield stone; robot #3d3a34; eyes and bar segments graphite #26241f and stone #a39d92; gold muted to #c9a24a. No white in the scene.
- **Drifting shapes**: 12 percent opacity in dark (20 in light), so the shield top right no longer reads as a stray mark. Focus ring is `--color-primary`, so it is stone now.
- **Audit in the browser, dark, 375 and 1280 px**, on `/`, `/try`, `/evidence`, `/pricing`, `/agents`, `/setup`, `/calls/fx0000000001`, `/dashboard`: no text under 4.5:1, no sideways scroll, and no blue or navy colour left in any computed color, background, border, fill, stroke or outline (the one blue-leaning hit is the sage `ok` green). The QR keeps its fixed navy on a light tile, as DESIGN.md says.
- Before and after (landing and `/try`), outside the repo: `/Users/anx/Library/Application Support/Claude/side-session-notes/local_2558047b-0388-493a-af88-f1d1268c2f40/api-22-dark/` (`landing-before.jpg`, `landing-after.jpg`, `try-before.jpg`, `try-after.jpg`).
- DESIGN.md "Landing hero" still says "colors mixed from the tokens, so dark mode needs nothing extra"; that is no longer true, please update it.

Checks: typecheck clean, `npm test` 770 passed, `npm run test:e2e` 296 passed and 16 skipped, then the 4 theme tests fixed by one line (`DARK` in `theme.spec.ts` was the old navy, now `rgb(20, 19, 17)`) and theme, shell and keeper-idle rerun: 78 passed. `npm run build` ends with the route table, `.orchestra/check.sh` exit 0.

## Earlier

Dec 20, 17:40 (UTC+5). Package `api-21-site-proof`, branch `pkg/api-21-site-proof`, head 434a504, 4 commits on main ce33975, one per item, all pushed. Ready to merge.

- **1. `/agents` "What the agent will not pay"** (0149f04): the five rows of the README table, the "Nothing was paid." line, the one limit (a new address per call, so it cannot tell an allowed API changed address), link to `mcp-safety.test.ts`.
- **2. `/evidence` "Check it yourself"** (b26dce8): `cd web && npm ci && npm run verify:judge`, what it checks, and 6 real lines from my run today against live (it ended `16 of 16 checks passed`, exit 0), labelled as part of our own run. Links to SECURITY.md and the 83 vectors on GitHub. The old "Check them yourself" heading is now "Check only the transactions", so two headings do not read alike.
- **3. `/evidence` "Privacy and trust"** (e3cf9b8): both README tables condensed, the masking list, the auditor viewing key.
- **4. Landing proof line** (434a504): "Check it all with one command" to `/evidence#verify`, "what stays private and who is trusted" to `/evidence#privacy`. `hero/*` untouched.

**README and code differ, I followed the code:** `redact.ts` also masks Zcash spending and viewing keys and long random strings; the README list leaves them out. And `audit:payments --decrypt` checks only the published payments, so the site says the auditor sees every payment in their own watch-only wallet, and `--decrypt` checks the published ones.

Checks:
```
$ .orchestra/check.sh; echo $?     # 0, no output
$ npm run typecheck                # no output
$ npm test                         # 770 passed on the 2nd full run; the 1st had 1 failed: overpay-once.test.ts "a retry after a served answer ..." (0.08 s deadline under load, passes 3/3 alone, not my files)
$ E2E_PORT=3121 npm run test:e2e   # 306 passed, 16 skipped (4.7m)
$ npm run build                    # route table, /agents and /evidence listed, no errors
```
Note: another worktree's e2e server on port 3100 was answered by `reuseExistingServer` once and served old pages; use `E2E_PORT` per worktree.
UI in the built-in browser: `/evidence` and `/agents` at 375 light, 768 dark, 1280 dark, landing at 1600; scrollWidth equals the viewport at each. The sample output scrolls inside its box on phones, like the code blocks.

## Earlier

Dec 20, 16:40 (UTC+5). Package `api-24-qa-fixes`, branch `pkg/api-24-qa-fixes`, head bf1b638. All five items pushed, one commit each, ready to merge.

- **1. Wallet server line** (219042b), `/try`: now "If your wallet asks for a server, testnet.zec.rocks:443 is the one this site reads." No wallet is named.
- **2. Pricing** (c42b19b): cents show at most 2 decimals ("66.56 cents"), a cost under that shows as "under 0.01 cents", and integers stay in code. Under the table: "Confirmations is how many blocks a payment needs before the call is served. 0 means it is served as soon as the payment is seen, before it is in a block. Testnet coins have no value, so this server does not wait for a block." The last sentence appears only on testnet.
- **3. Footer and skip link** (6b531ca): the footer links were already 44 px tall at 375 px, measured on live and locally, so no CSS changed. A new e2e test keeps them at that height. A "Skip to content" link is the first Tab stop on every page. It moves focus to a wrapper around the page content in `app/layout.tsx`, so no page owned by api-21 changed.
- **4. Dashboard sign-in** (b515ae9): "Once signed in, the dashboard shows the paid calls, the earnings and the payments of this server. It is for the operator who runs it, so it asks for the operator token."
- **5. Demo routes line** (bf1b638), `/try` under the intro: "Summarize and translate are demo routes. Zatoll puts the same paywall in front of any API route." with the link "Use it in your own API (opens GitHub)" to the README section `#use-it-in-your-own-api` (anchor checked on main). Try e2e specs 84 passed; seen at 375 px dark.

Checks: `check.sh` exit 0, typecheck clean, `npm test` 36 files 770 passed, `npm run test:e2e` 304 passed 16 skipped (run before item 4; then dashboard and devices specs 31 passed), `npm run build` ends with the route table. UI checked: /pricing at 375 px dark with no sideways scroll; the skip link with the keyboard at 375 px.

## Earlier

Dec 20, 17:05 (UTC+5). Package `api-22-mascot-fun`, branch `pkg/api-22-mascot-fun`, head 9657e23, 2 commits, merges cleanly with main aae84f8. Only `web/src/features/landing/hero/{useKeeper.ts,Keeper.tsx,Robot.tsx,keeper.module.css}` and the new `web/tests/e2e/keeper-idle.spec.ts`.

- **Six new idle actions** (855e5f8, tuned in 9657e23). The idle list is now 8, picked at random and never the same twice in a row, plus a rare one: `twitch` (moustache twitches, 1.2 s), `watch` (the keeper raises a pocket watch and looks at it, 2.4 s; paper and ink, so it never reads as the coin), `wiggle` (robot antenna sways, 1.6 s), `wave` (robot waves its free arm, 1.8 s), `glance` (keeper looks at the robot, the robot tilts its head back and shrugs, 2.4 s), and the rare `peek`, about 1 in 10 (the bar lifts 12 degrees with no coin while the keeper looks at the robot, then comes down; payment lifts it 74 degrees with the coin). The gaps, blinking, payment priority and reactions work as before. All of it sits under `prefers-reduced-motion: no-preference`, and the watch stays hidden when motion is reduced. No new library, no gradient or glow, every file under 200 lines (CSS 194).
- **Seen in the built-in browser:** each new pose frozen mid-action in light and dark at desktop width. The first pass hid the robot's wave behind its head, fixed in 9657e23. Running live at desktop: `tip`, `glance`, `look`. At 375 px touch: `paid` once, then `beep` and `watch`, no sideways scroll (scrollWidth 375). Reduced motion is covered by e2e `nothing moves in the hero with reduced motion`; the browser pane cannot emulate it.
- **New e2e** `keeper-idle.spec.ts`: a fake clock runs 160 s, and every action is an idle one, none twice in a row, more than three different ones, no `paid`.

Checks:
```
$ npm run typecheck        # no output
$ npm run test:e2e         # 300 passed, 16 skipped (4.2m)
$ .orchestra/check.sh; echo $?
0
$ npm test                 # 769 passed, 1 failed: overpay-once.test.ts "a retry after a served answer ..." on base ce33975
```
That one failure is not in hero code: the same test passes 9/9 on current main (core-43 changed it), and this branch does not touch it.

## Earlier

Dec 20, 16:40 (UTC+5). Package `api-23-docs-tidy`, branch `pkg/api-23-docs-tidy`, head 1fb39ce, 4 commits, merges cleanly with main ab616e4. Only `README.md`, `docs/*` and `.orchestra/README.md` and `.orchestra/video.md` touched.

- **1. README** (3947700, 1fb39ce): 421 to 377 lines, judge-first order with a contents line: intro, try it, check it, how it works (Zcash use, protocol, x402 diff), use it in your own API, MCP, privacy, the real sale, testing, limitations, disclosure, team, submission. Removed repeats: the problem and how-it-works were said twice, the trust table and store retention (in `docs/threat-model.md`), the MCP refusal table (now one bullet linking `SECURITY.md`). Testnet setup and the 402 field table are in `<details>`. No claim added beyond item 2 and 3. The route listing is the current `summarize/route.ts` (main had added `redact`, the old README quoted the earlier file). `TODO(submission)` line kept.
- **2. Use it in your own API**: the real route file, the options (`route`, `priceZat`, `schema`, `description`, `minConfirmations`, `ttlSeconds` with defaults from `with-paywall.ts`), files to copy (`features/paywall/`, `features/payments/`, `lib/zcash/`, `lib/env.ts`, `lib/rate-limit.ts`, `fixtures/chain/default.json`; optional `api/paid-routes.ts`, price list route, `app/calls/`, `features/receipt/`), and the settings (`ZCASH_NETWORK`, `CHAIN_SOURCE`, `ZECD_*`, `ZECD_MAIN_WATCH_*` on mainnet, `REQUEST_HASH_KEY`, `DATA_DIR`). Every path checked.
- **3. ironwood**: source found. zecd v0.11.0-rc1 `src/pools.rs` lines 13 to 23 say Ironwood (NU6.3) is Orchard "V3" notes received at ordinary Orchard addresses, no receiver of its own. README now cites https://github.com/zecrocks/zecd/blob/v0.11.0-rc1/src/pools.rs#L13-L23 (200). **For core-44 (Askar):** the comment at `web/src/lib/zcash/zecd-client.ts:20` still says no zecd documentation defines it; not my file.
- **4. docs/** (9b2f47f, 84ca0db): `docs/video.md` moved to `.orchestra/video.md` (no repo file linked it). `docs/how-we-built-it.md` folded into `.orchestra/README.md` (it was the same process story) and deleted; the README disclosure links `.orchestra/README.md` once. Threat model: its evidence and "not covered" sections now link the README and `SECURITY.md#gaps` instead of repeating; it links `SECURITY.md` at the top, `SECURITY.md` already links it. No repeated tables left.
- **5. `.orchestra/README.md`**: 19 lines, what each file and folder is, how the work ran, and that it is process material not needed to run the app.

Checks:
```
$ python3 links.py   # every relative link and #anchor in README.md, SECURITY.md, docs/*.md, .orchestra/README.md
69 relative links in 5 files, 0 broken
$ .orchestra/check.sh; echo $?
0
```
GitHub render checked with `gh api markdown` (gfm): 14 tables, 2 `<details>`, the protocol list stays one numbered list. No page or code changed, so no tests or UI pass run.

## Earlier

Dec 20, 15:50 (UTC+5). Package `api-19-site-ux`, branch `pkg/api-19-site-ux` (old name deleted on GitHub), head ef632f0. All three items pushed, ready to merge.

- **1. What the server refuses** (2fed6e2, fix in 970e192), `/evidence`: three buttons, each one real POST to `/api/summarize` with an X-PAYMENT that withPaywall refuses. No call is created and nothing is paid. Reuse of paid call `zg01rk1t4vpk` with another text: live answers **409** "issued for a different request body" (checked by curl on z402.anxchywl.dev; fixture copies answer 404, and the line says so). Unknown call id `000000000000`: **404**. Other network: **400**. Expired call left out: the server answers 410 only for a real expired call, which a button cannot make without creating one. Note: the newest evidence call `a5tdeap75g2c` is a translate call, so it would get 404 on summarize; the probe uses the first one.
- **2. Break-even** (38d5129), `/pricing`: price of one summary, median Overpay `costCents` over the served summaries in this server's store, the ZEC price where a call pays for its model, and the margin at a dated reference (666 USD, CoinGecko, 19 Dec, no live feed). Integer micro-cents in code. Fixture mode labels the orders as synthetic; with no stored cost it shows only the price. Fixture: 0.08 cents, break-even 0.80 USD.
- **3. Payer notes** (3c6cfa3, copy fixed in ef632f0 as the moderator asked), `/try` payment step: "Leave the memo as it is. It lets you find this call in your wallet history." and, on testnet, "In Zingo, use the server testnet.zec.rocks:443, the one this site reads." No-memo payments unchanged.

Checks: `check.sh` exit 0, typecheck clean, `npm test` 30 files 567 passed, `npm run test:e2e` 298 passed 16 skipped, `npm run build` ends with the route table. UI walked at 375 px dark and 1280/1600 px light: no sideways scroll, answers show in place.

Dec 20, 15:40 (UTC+5). Package `api-20-vectors-redact`, branch `pkg/api-20-vectors-redact`, head 57712b6. All three items pushed. Item 1 (18ce5bd) is already on main.

- **1. Official vectors** (18ce5bd): ZIP-321 from zcash/zips `7b9e678` and unified addresses from zcash/zcash-test-vectors `6a87933`, data only, in `web/fixtures/vectors/` with a README. **README line: 83 official vectors, all behave as specified:** 10 amounts, 10 invalid URIs refused, 60 unified addresses round-trip and are refused on the wrong network. The ZIP's 3 valid URIs (Sapling, multi-payment) are refused on purpose, single payment to a UA only. No behaviour changed. Our check reads prefixes, so checksums stay with zecd.
- **2. Redactor** (53eec3a): `features/overpay/redact.ts`, called in the summarize and translate routes. Caller sees `call.result.redacted`. Added that optional field to `CallResultSchema` in `features/payments/schema.ts`, one line outside the brief's list, please confirm. Request hash unchanged.
- **3. SECURITY.md** (57712b6): 13 rows, 30 test names checked verbatim, gaps listed (leaked viewing key has no test).

Checks: `check.sh` exit 0, typecheck clean, `npm test` 32 files 736 passed, `npm run build` ends with the route table. No page changed, no e2e run.

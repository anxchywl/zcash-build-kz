# Build log

One line per notable event: research waves, decisions, packages and who built them, bugs QA caught, spend. The README's "Existing work and AI assistance" section is written from this.

- Dec 19 01:00 kit prepared before the event: orchestration, rules, secret scan, CI. No product code.
- Dec 19 02:30 moderator session started (Opus 5.5, medium). Read all local notes. Spike briefs S1-zecd (Askar), S2-zip321-qr (Nurs), S3-zns (Codex plus Nurs) written.
- Dec 19 02:45 read r5 and r6; top 3 revised (club treasury dropped, pay-per-call for APIs and agents added).
- Dec 19 06:10 S3 ZNS spike done by Codex GPT-6.2 Sol (sandbox blocked its commit; moderator committed). Resolve works on testnet, Zcash.me is mainnet only. Payment step left for Nurs.
- Dec 19 06:50 moderator wrote the idea-neutral scaffold in web/: Next.js 15, ChainClient interface with a synthetic fixture client, ZIP-321, memo, address and zatoshi helpers; 11 Vitest and 4 Playwright tests pass locally.
- Dec 19 07:10 S1 zecd spike by Askar reviewed and merged. Moderator probed RPC shapes on a throwaway unfunded testnet zecd (deleted after), then added the zecd ChainClient; 18 unit and 4 e2e tests pass.
- Dec 19 07:30 Max squashed main into four commits and force-pushed (files identical to 8961d49; S1 authorship kept). From now on: small commits only, no history rewrites, delete each branch on GitHub and locally after merge.
- Dec 19 07:35 watch.sh started under Monitor. Top 3 outlines (lanes, first briefs, 5-step demos) added to local OPTIONS.md. Opening-call questions in STATUS.md.
- Dec 19 08:55 CI sped up: e2e reuses the build, Playwright browser cached, apt only when chromium cannot start, no auto-cancel on main. e2e step 32 s to 6 s, check job about 66 s (was about 80 s).
- Dec 19 19:30 Idea chosen by the team: z402, shielded pay per call (VI Developer Tools + Overpay). SPEC.md, DESIGN.md, 15 briefs, frozen schemas, API fixtures, route stubs; tsx and lucide-react added.
- Dec 19 19:20 Judge on the spec: 75/100. Fixes folded: x402 body and X-PAYMENT header, Orchard-only addresses, operator token on dashboard and operator routes, public receipt without address, memo or txid, agent note pre-split, light-server and fee rows in the threat model, judge path with docs/evidence.md, honest self-funding wording.
- Dec 19 19:40 Spec pass 3: payment audit is must-have 4 (core-6-audit, docs/evidence.json, npm run audit:payments with no daemon); pre-mortem folded (12-note split and note precheck, no fixed seconds in the voice, top-up recorded by Sun 15:00, live label, infra/zecd/setup.sh, fixture banner wording); consistency pass (stats moved to features/stats, core-5 to Codex, schedule table).
- Dec 19 19:50 Judge on spec at 10b32c4: 76/100 (Usefulness 3: x402 on Zcash not new, generic summariser, nominal loop). Fixed two privacy contradictions (transparent-source payments, evidence scope). Open for Max: publish a throwaway testnet UFVK outside the repo; promote the mainnet paid call (nice-to-have 1).
- Dec 19 20:00 Max decided: no viewing key is published anywhere; one real mainnet sale is must-have 5 (Max pays one call from his own wallet, treasury_watch watch-only on the server, top-up spends exactly that call after 10 confirmations, Sun 13:00 to 15:00); ui-4-receipt stays, first cut if behind at Sun 12:00.
- Dec 19 20:10 Judge 81/100 on 1d7293e. Max approved its three cheap fixes as brief additions: 5-line route, comparison and cost line in README and landing (name collision check), fixture agent loop labelled simulated, committed --decrypt transcript, 24 h output purge (PURGE_AFTER_HOURS) and receipt-link bearer row.

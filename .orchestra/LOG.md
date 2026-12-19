# Build log

One line per notable event: research waves, decisions, packages and who built them, bugs QA caught, spend. The README's "Existing work and AI assistance" section is written from this.

- Dec 19 01:00 kit prepared before the event: orchestration, rules, secret scan, CI. No product code.
- Dec 19 02:30 moderator session started (Opus 5.5, medium). Read all local notes. Spike briefs S1-zecd (Askar), S2-zip321-qr (Nurs), S3-zns (Codex plus Nurs) written.
- Dec 19 02:45 read r5 and r6; top 3 revised (club treasury dropped, pay-per-call for APIs and agents added).
- Dec 19 06:10 S3 ZNS spike done by Codex GPT-6.2 Sol (sandbox blocked its commit; moderator committed). Resolve works on testnet, Zcash.me is mainnet only. Payment step left for Nurs.
- Dec 19 06:50 moderator wrote the idea-neutral scaffold in web/: Next.js 15, ChainClient interface with a synthetic fixture client, ZIP-321, memo, address and zatoshi helpers; 11 Vitest and 4 Playwright tests pass locally.
- Dec 19 07:10 S1 zecd spike by Askar reviewed and merged. Moderator probed RPC shapes on a throwaway unfunded testnet zecd (deleted after), then added the zecd ChainClient; 18 unit and 4 e2e tests pass.

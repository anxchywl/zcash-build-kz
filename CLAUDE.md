# Project rules

Every session in this repo loads this file on every turn: the moderator, builders, QA, Codex and any other agent. Keep it short. Add a line only if leaving it out would cause a real mistake.

## Event
- Zcash Build Weekend Kazakhstan. Build from Saturday Dec 19, 11:00 to Sunday Dec 20, 23:59 (UTC+5). Online.
- Judges read the code, the README and a video of up to 3 minutes, a week later, with no chance to ask us anything.
- Score: Functionality 30, Use of Zcash 25, Usefulness and creativity 20, Privacy and security 15, Code and docs 10. First place needs 80/100. Ties go to Use of Zcash.
- Hard rules: real Zcash functionality on testnet (TAZ) or mainnet with tiny amounts; never show a mocked transaction as real; disclose AI help and reused code in the README; no keys, seeds or contact details in the repo or the video.

## Project
- What we build: z402, an HTTP 402 paywall so AI agents pay per API call in shielded ZEC (VI Developer Tools + Overpay challenge).
- Stack: Next.js 15 (App Router, TypeScript strict) in `web/`, zod, qrcode, Vitest, Playwright. Chain access through zecd 0.11.0-rc1 in light mode against `testnet.zec.rocks`, behind `ChainClient`.
- Layout of `web/`: `src/app/` routes and pages; `src/features/<name>/` one folder per feature (added at spec); `src/lib/zcash/` chain interface, ZIP-321, memo, address, zatoshi; `src/lib/env.ts` the only reader of process.env; `fixtures/chain/` chain fixtures; `tests/unit/`, `tests/e2e/`.
- Chain data comes only through `getChainClient()` from `@/lib/zcash`. `CHAIN_SOURCE=fixture` (default, CI) serves `fixtures/chain/default.json`, which is synthetic; the UI must label fixture data as such. `CHAIN_SOURCE=zecd` reads testnet through zecd 0.11.0-rc1 and a watch-only wallet (`ZECD_*` in `web/.env.example`; daemon setup in `.orchestra/research/spike-1.md`). Received funds are spendable only after 10 confirmations; never build a flow that spends what it just received.

## Commands
All from `web/`.
- Dev: `npm run dev` (port 3000; another worktree: `PORT=3001 npm run dev`). Healthy: `GET /api/health` returns 200 with `"source":"fixture"`.
- Test: `npm test` (Vitest, all pass) and `npm run test:e2e` (Playwright on port 3100, fixtures mode, desktop and 375 px).
- Typecheck: `npm run typecheck`, no output.
- Build: `npm run build`, ends with the route table and no errors.
- Checks: `.orchestra/check.sh`, expect no output and exit 0. It runs automatically when a turn ends and blocks the turn while it fails. Fix what it reports; never bypass it.

## Workflow
- `.orchestra/` is the source of truth: `SPEC.md` (what and the demo), `DESIGN.md` (look), `STANDARDS.md` (design rules, copy rules, edge cases), `briefs/` (one per package).
- **Board.** Read `.orchestra/BOARD.md` and run `.orchestra/board.sh` before you start. Never edit the board on a package branch; push your branch and the board updates itself.
- Work only on your brief, only in its files. On a conflict with `SPEC.md`, an interface or a file you do not own, stop and ask the moderator.
- Plan before code. For a change you cannot describe in one sentence, write the plan first.
- **Verify before reporting** with the `verify` skill: run the brief's checks and paste their real output. For UI, open it in the built-in browser at 375 px and desktop. Never write "should work".
- Commits: small, conventional (`feat:`, `fix:`, `test:`, `docs:`, `chore:`), lowercase, subject only. Never push to `main`, never merge, never force-push. The moderator merges.

## Architecture
- Feature folders: one folder per feature holding its UI, server code and types; shared UI in one `ui` folder; infra (chain client, env, rate limit) in one `lib` folder. Features import each other only through their `index` file.
- Only server code touches keys, the chain client and paid APIs. The browser never sees a viewing key or a secret.
- One schema per entity (zod or the language's equivalent) is the source of its types and validation. Validate every input at the server boundary.
- Env vars are read and validated in one module; secrets are checked when used, not at import, so CI builds without them.
- Money is integer zatoshi end to end. Conversions to ZEC, KZT or USD happen only for display.
- No new library, state manager or abstraction unless the brief asks. Files stay under about 200 lines. No dead code, commented-out code or debug logs. Comments only for a non-obvious why.

## Secrets
- Keys, seeds, viewing keys and tokens live only in `.env` (git-ignored); `.env.example` lists names with placeholders.
- Never read, print or paste `.env`. Never `git add -A` or `git add .`; add files by name.
- A pre-commit hook and CI run gitleaks with Zcash key rules. If either fires, stop and tell the moderator; do not work around it.

## Tokens
- Search first, then read only the lines you need. Tail logs (`| tail -50`).
- Do not re-read a file you just edited. Do not switch model or effort mid-session.
- At most one screenshot per check; prefer page text.

## Design and copy
- The look follows `.orchestra/DESIGN.md` tokens only: calm and specific, not AI-generated. Full rules in `STANDARDS.md` Part B.
- Never: gradients, glow, glassmorphism, emoji, icons in coloured circles, sparkle icons, stock illustrations, cards in cards, badge clusters.
- Copy: sentence case, plain words, verbs on buttons; no em or en dashes, no "…", no exclamation marks, no slogans, no filler (seamless, leverage, unlock, elevate, empower, delve, robust, effortless, game-changer, supercharge, revolutionize).
- Every screen has empty, loading, error and success states, works at 375 px and on desktop, keyboard and touch, contrast 4.5:1, targets 44 px.
- Edge cases: `STANDARDS.md` Part C, including the Zcash and money list. Your brief names the ones for your package.

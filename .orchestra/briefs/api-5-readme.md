# Brief api-5-readme: README and threat model

**Lane:** core
**Executor:** Askar (moved from api on Dec 20)
**Branch:** `pkg/api-5-readme`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** core-6 (`docs/evidence.json`) and all packages for final numbers; start the skeleton now

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
A judge who only reads the README understands what z402 does, runs it in fixture mode in 5 minutes, and sees exactly how Zcash is used and what still leaks. Code and docs 10 points, Use of Zcash 25.

## Context
- Follow `.orchestra/local/sources/PROJECT-README-TEMPLATE.md` sections and the README checklist (guide section 15). Never copy names or chat text from `.orchestra/local`.
- Sections: what and why, 60-second quick start (fixture), testnet setup (zecd from `web/infra/zecd/`, faucet; four daemons as in SPEC.md, Stack), how Zcash is used (the table from SPEC.md), threat model and 0-conf trust, the two wallets (testnet for payments, mainnet for the Overpay top-up), Overpay usage, limitations, AI and existing work disclosure, submitted commit and video link, real txids.
- No viewing key is published, in the repo or outside it; the judge path is fixture mode plus `npm run audit:payments` Level 1. Say so plainly.
- A section "The real sale": the one mainnet call, its txid, the top-up txid that spent it, the Overpay order, all from `docs/evidence.json`; testnet earnings have no value and the README says so.
- "Make your own route paid in 5 lines": the real `withPaywall` usage (import, handler, `export const POST = withPaywall(handler, { route, priceZat })`), copied from `src/app/api/summarize/route.ts` once api-3 lands, never invented.
- A short comparison table: z402, x402 on public chains, and any existing Zcash 402 or pay-per-call work; columns: payer visible on chain, amount visible, needs an account, verification. Plain facts only.
- A cost line: the payer adds the 10000 zat ZIP-317 fee on a 100000 zat call (10 percent at this price, less at higher prices), and throughput is bounded by notes: 12 notes give about 12 sends per 3 to 4 blocks, so about 3 to 4 calls a minute from one agent wallet.
- Check whether the name z402 collides with an existing project (GitHub, npm, the Zcash forum) and report what you find; do not rename without the moderator.
- `docs/threat-model.md` holds the long version; README links it. It includes the UFVK row (what a stolen key reveals), the timing correlation, the public price, the 24-hour output purge (the prompt is never stored) and the receipt link as a bearer callId limited by the request-hash check.
- README first screen: fixture mode is the supported install for a judge; the live path is documented with `web/infra/zecd/setup.sh` but needs Docker, faucet funds and an Overpay key.
- A short section "How z402 differs from x402", copied in substance from SPEC.md: x402 layout, no facilitator, `X-PAYMENT` carries only the callId, verification by our own viewing key. Never call it x402-compatible.
- Judge path, near the top: run every screen in fixture mode in a minute with no daemon or key; then `npm run audit:payments` (no daemon, no key) re-checks every txid in `docs/evidence.json`; then `docs/evidence.md`, the human view of the same file: one table row per entry (kind, network, txid with explorer link, height, amount, seen after, Overpay order id, date). Write it from `docs/evidence.json` after core-6 commits it; never add an entry that is not in the JSON. Say plainly which numbers are testnet (no value) and which are mainnet.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `README.md (repository root)`
- `docs/threat-model.md`
- `docs/evidence.md`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
Commands and names exactly as in `web/package.json` and SPEC.md.

## Steps
1. Write the skeleton with every section and TODO markers only where numbers come later.
2. Paste the committed `docs/audit-decrypt.txt` (core-6) into `docs/evidence.md` under "Decrypted with our own viewing key", and say that the key itself is never published. Fill `docs/evidence.md` (txids, Overpay order ids, timings) and screenshots after the first testnet run.
3. Have the `judge` subagent read it; fold its cheapest fixes.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Privacy claims: every claim says what Zcash protects and what still leaks (IP, timing, prompt text at Overpay).

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. A fresh clone with only the README steps reaches `GET /api/health` 200 in fixture mode; paste the commands.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Marketing copy. Claims the code does not back.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

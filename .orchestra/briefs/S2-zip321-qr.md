# Brief S2: ZIP-321 QR spike (real wallet pays our link)

**Lane:** ui
**Executor:** Nurs (fresh Opus 5.5 session, medium)
**Branch:** `spike/S2-zip321-qr`, in its own worktree, cut from `main`
**Depends on:** none to start. Step 5 uses Askar's S1 watch wallet if it is up; otherwise check receipt in the paying wallet's history and say so.
**Timebox:** 45 minutes of work, hard stop at 60.

Read only this brief. No product code; this is a spike. Do not read the rest of the repository.

## Goal
Prove that a wallet a judge can install scans a ZIP-321 QR we generate, keeps the amount and memo, and pays on testnet. Find which wallets get it right. This is the riskiest step of every option's demo.

## Facts you need (checked 19 Dec 2026)
- ZIP-321 spec: https://zips.z.cash/zip-0321. URI shape: `zcash:<utest1 address>?amount=0.0001&memo=<base64url>&message=<text>`.
- The memo param is the raw memo bytes in **base64url without padding**, at most 512 bytes, and only valid for shielded receivers. `message` and `label` stay in the payer's wallet; only the memo goes on chain.
- npm: `qrcode` 1.5.4 (SVG output), `zcash-zip321` 0.1.1 (`parsePaymentRequest` to validate). About 15 lines of TS build the URI.
- Unified addresses only (`utest1...`). NU8 is active; use NU8-ready wallet versions only:
  - Zingo 3.1.1 (iOS, Android; testnet mode in settings; scans QR; shows memos)
  - Zingo PC 3.1.1 (macOS, Windows, Linux; paste the URI)
  - Zkool 6.40.1 (Android, iOS, desktop; scans QR)
  - Vizor 0.0.71+: install the separate `Vizor-Testnet-macos.dmg`, not the main build
- Faucets: https://fauzec.com (1 TAZ per address per 24 h) and https://faucet.testnet.valargroup.dev (0.125 TAZ per IP per 24 h).
- Known risk: some wallets let the payer edit or drop the memo, or ignore it. That is exactly what we need to learn.
- Testnet blocks average about 25 s. Never put a seed phrase in git, the result file or a screenshot.

## Steps
1. In `.orchestra/research/spike-2/`, write a tiny Node script (`node make-qr.mjs <address> <amount> <memo text>`) that builds the URI with a base64url memo, validates it with `zcash-zip321`, and writes `qr.svg` plus prints the URI. Use the receiving address from Askar's S1 `notary` wallet if available, otherwise a fresh Zingo testnet address of your own.
2. Install Zingo on your phone, switch to testnet, fund it from a faucet.
3. Scan the QR and pay 0.0001 TAZ with memo `v1:` plus 64 hex chars. Note whether amount and memo were prefilled, editable, or lost.
4. Repeat with at least one more wallet (Zkool, or Zingo PC by pasting the URI). Vizor Testnet if time allows.
5. Confirm on the receiving side that the memo arrived byte-for-byte (S1 watch wallet `listtransactions` `memoStr`, or the receiving wallet's history).
6. Try one edge case: a memo of exactly 512 bytes and one of 513. Record what the script and the wallet do.

## Acceptance checks
1. A wallet compatibility table in the result: wallet, version, platform, scans QR, amount kept, memo kept, memo editable, time to seen, time to confirmed.
2. The exact script and the URI it produced are in `spike-2/`. No seeds, no screenshots of seed screens.
3. `.orchestra/check.sh` exits 0 on your branch.
4. `git diff --stat main...spike/S2-zip321-qr` shows only the files below.

## Files you own
- `.orchestra/research/spike-2.md`
- `.orchestra/research/spike-2/` (script, `package.json` if needed, `qr.svg`)

## Out of scope
Any app UI, styling, Next.js. Do not fix a wallet's bug; record it.

## When you are done
- Commit on your branch (`docs: spike 2 zip-321 wallet results`), push the branch. Do not merge.
- Report in at most 150 words: which wallet we tell judges to use, and what breaks.

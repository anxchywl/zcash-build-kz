# Brief core-6-audit: Evidence export and payment audit

**Lane:** core
**Executor:** Askar
**Branch:** `pkg/core-6-audit`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** core-2 (real paid calls in the store), core-4 (the mainnet top-up txid). Steps 1 to 3 can start at once.

Read this brief and `.orchestra/SPEC.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
A judge who cannot run our daemon can still check that every transaction we claim is real: `npm run audit:payments` reads `docs/evidence.json` and re-checks each txid against the chain in about a minute, with no daemon and no key. With `--decrypt` and a viewing key, it also checks amount and memo. Must-have 4 and the judge path.

## Context
- `docs/evidence.json` follows `EvidenceSchema` (you write it in `src/features/audit/schema.ts`): `{ generatedAt, entries: [{ kind: "call" | "topup", network: "test" | "main", txid, height, amountZat, memo, callId | null, overpayOrderId | null, seenAfterSeconds | null, fundedByCallIds: string[], at }] }`. A top-up lists the mainnet callIds whose earnings it spent; a call has an empty list. Txids, heights and amounts are public facts once we publish them; a memo is published only for our own demo calls (`z402:<callId>`).
- `npm run evidence` builds it from the call store (`listCalls`, `listTopups` from `@/features/payments`): every served testnet call with a confirmed height, and every top-up. Only calls the team paid itself go in: the export takes the callIds to include from `--calls <id,id>` (or the agent CLI log), never every call in the store. It never writes addresses or keys. Run it on the machine with the real store, then commit the JSON.
- Level 1, default, no daemon and no key. Timebox 45 minutes to pick the endpoint: a public testnet and mainnet block explorer HTTP API, or lightwalletd `GetTransaction` over plain HTTP if a public server offers gRPC-web. Check that each txid exists and is mined at the stated height. No new library unless the brief's moderator agrees; ask first if gRPC needs one. If neither works in the timebox, stop and tell the moderator. The fallback is Level 2 only, and the README then says a judge needs Docker.
- Level 2, `--decrypt`. Uses a fresh watch-only zecd wallet named by `ZECD_AUDIT_WALLET` (default `audit`), imported from our own viewing key, operator only, with the same daemon variables as the server (`zecdAuditConfig()` in `src/lib/env.ts`). Checks `amountZat` and `memo` per txid through `getIncoming`. No viewing key is published anywhere, in the repo or outside it; judges use Level 1.
- Output: one line per entry (kind, network, txid short, height, level 1 result, level 2 result if run), then a summary. Exit code 0 only when every entry passes.
- CLIs run with `tsx`; `npm run evidence` and `npm run audit:payments` are already in `package.json`. Do not edit `package.json`.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/features/audit/index.ts`
- `src/features/audit/schema.ts`
- `src/features/audit/export.ts`
- `src/features/audit/check.ts`
- `scripts/evidence.ts`
- `scripts/audit.ts`
- `../docs/evidence.json` (repository root `docs/`)
- `../docs/audit-decrypt.txt`
- `tests/unit/audit.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`@/features/payments` (`listCalls`, `listTopups`, `Call`, `Topup`) and `getChainClient()` from `@/lib/zcash`, exactly as in SPEC.md. `EvidenceSchema` is read by api-5 for `docs/evidence.md`; once merged, do not rename its fields.

## Steps
1. Write `schema.ts` and `export.ts`: pure `buildEvidence(calls, topups, now)`.
2. Pick the Level 1 endpoint within the timebox; write `check.ts` with an injectable `fetch`: `checkMined(entry)` and `checkDecrypted(entry, chain)`.
3. Write `scripts/evidence.ts` and `scripts/audit.ts` (flags `--decrypt`, `--file`).
4. Tests: `buildEvidence` skips unserved and unconfirmed calls and never outputs an address; `checkMined` pass, wrong height, unknown txid, endpoint down; `checkDecrypted` amount mismatch and memo mismatch.
5. After the first real testnet calls and the top-up: run `npm run evidence`, commit `docs/evidence.json`, run `npm run audit:payments` and paste the output.
6. Run `npm run audit:payments -- --decrypt` with our own `audit` wallet and commit its full output as `docs/audit-decrypt.txt` (one line per entry: txid, callId, amount, memo match). It holds only our own demo payments and no key. api-5 quotes it in `docs/evidence.md`; ui-5 shows it in the video.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Endpoint down or rate limited: that entry says "could not check", exit code 1, never a pass.
- A txid reorged out or still in the mempool: fails with the reason.
- Mainnet and testnet entries in one file: each checked on its own network.
- Empty or malformed `evidence.json`: a clear error, exit code 1.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test -- audit` passes.
3. `npm run audit:payments` on the committed `docs/evidence.json` prints every entry as passed and exits 0.
4. `npm run audit:payments -- --decrypt` with the `audit` wallet passes on the testnet entries.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck). No viewing key, address or seed in `docs/evidence.json`.

## Out of scope
Publishing any viewing key (decided: never). A web page for the audit. Changing the call store.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

# Brief core-2-refresh: Chain refresh and matching

**Lane:** core
**Executor:** Askar
**Branch:** `pkg/core-2-refresh`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** core-1 merged (store and `getCall`)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
A call moves from requested to seen within seconds of the payment entering the mempool, then to confirmed, using only the watch-only wallet. This is demo step 2, the line "seen after 4 s".

## Context
- `getChainClient().listIncoming({ address })` returns `IncomingTx[]` with `height` null in the mempool (spike 1: 0-conf with memo in 3 s, 1 conf in about 52 s).
- Matching is by address (one address per call). The memo is recorded but not required to match.
- Status rules: no tx and now > `expiresAt` gives `expired`; sum of `amountZat` of the call's txids under `amountZat` gives `underpaid`; enough and every counted tx has `height` null gives `seen`; enough and `confirmations >= max(1, minConfirmations)` gives `confirmed`. First tx after `expiresAt` sets `late: true`. A tx that disappears (reorg or expiry) is dropped from `txids`; a served call stays served.
- zecd errors raise `ChainUnavailableError`; let them through so routes answer 503.
- Viewing key: run `zecd init --help` (and the RPC help for key import) and report whether zecd 0.11.0-rc1 accepts an incoming-only viewing key (UIVK). If it does, note the exact command for the README; the server then needs only the UIVK. If not, we keep the UFVK and the threat model says so.
- The same code serves the mainnet run: with `ZCASH_NETWORK=main`, `zecdConfig()` already points at the mainnet daemon and `treasury_watch`. Test once on mainnet that `newAddress()` returns a `u1` Orchard-only address and that the payment is seen.
- `newAddress()` must return an Orchard-only unified address: zecd `z_getaddressforaccount` with receiver types `["orchard"]`. Check the decoded address has no transparent or Sapling receiver and throw if it does. If `listIncoming` reports a pool, ignore any transparent entry and log nothing about it beyond a counter.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/features/payments/refresh.ts`
- `src/features/payments/match.ts`
- `src/lib/zcash/` (`newAddress` receiver types, `listIncoming` fixes)
- `tests/unit/zecd-client.test.ts`
- `tests/unit/payments-match.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`@/features/payments` exactly as in SPEC.md, Architecture: `createCall`, `getCall`, `refreshCall`, `isPaid`, `markServed`, `listCalls`, `recordTopup`, `listTopups`, `toPublic` (drops address, memo and txids), `toOperator`. Schemas in `src/features/payments/schema.ts` are frozen; do not edit that file. `ChainClient` in `src/lib/zcash/chain.ts`: you may add methods, never change existing signatures.

## Steps
1. Write `match.ts`: a pure `applyIncoming(call, txs, nowSeconds): Payment` with the rules above.
2. Write `refresh.ts`: `refreshCall(id)` loads the call, skips chain reads for served calls older than 1 hour, calls `listIncoming({ address })`, applies `applyIncoming`, saves only when the payment changed.
3. Make `zecdClient().newAddress()` Orchard-only and test it against a recorded RPC answer.
4. Unit tests for every status, overpaid, paid twice, late, reorg drop, and the 0-conf vs `minConfirmations` 1 case.
5. On testnet with `CHAIN_SOURCE=zecd`: create a call from a Node one-off or the stub route, pay it from the `agent` wallet, call `refreshCall` until seen. Record seconds to seen and to confirmed in the report.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Payment state: not seen, seen in mempool, 1 confirmation, expired, underpaid, overpaid, paid twice, paid to an old request (late), reorg drop.
- Chain access: zecd down or wallet syncing gives `ChainUnavailableError`, never a fake paid state.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test -- payments-match` prints every status case passing.
3. Testnet run: the call reached `seen` in under 30 s and `confirmed` after; paste the timestamps and the txid.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Background polling or a worker. Routes call `refreshCall` on demand.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

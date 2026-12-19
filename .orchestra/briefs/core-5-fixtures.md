# Brief core-5-fixtures: Real testnet fixtures

**Lane:** core
**Executor:** Codex (GPT-6.2 Sol, `.orchestra/codex_in.sh`), run by Askar's lead in his worktree with his zecd up
**Branch:** `pkg/core-5-fixtures`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** core-2 (a real paid call to record)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
CI and the UI run on data recorded from a real testnet run instead of synthetic data, so fixture mode shows the real shapes.

## Context
- `fixtures/chain/default.json` follows `FixtureFileSchema`; set `recordedFrom` to `testnet`.
- Record: one paid call seen and confirmed, one underpaid, one unpaid address. Strip nothing secret; addresses and txids are public on testnet, never record a viewing key.
- Add the daemon files the team and a judge need to reproduce: `infra/zecd/compose.yml`, `infra/zecd/zecd.toml.example` from spike 1 with placeholders only, and `infra/zecd/setup.sh` that runs the init steps with the daemon stopped (spike 1: datadir lock), starts it, waits for `/readyz` and prints the next command (fund from the valargroup faucet, then `npm run agent -- --split 12`). It never prints or stores a key.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `fixtures/chain/default.json`
- `fixtures/chain/*.json`
- `infra/zecd/compose.yml`
- `infra/zecd/zecd.toml.example`
- `infra/zecd/setup.sh`
- `tests/unit/zcash.test.ts (only expectations tied to fixture values)`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
`FixtureFileSchema` in `src/lib/zcash/types.ts`.

## Steps
1. Run the core-2 testnet flow three times (paid, underpaid, unpaid) and capture `listIncoming` output.
2. Write the fixture file and update tests that pin fixture values.
3. Copy compose and toml example from spike 1 into `infra/zecd/` with placeholders, and write `setup.sh`; run it once on a fresh datadir and paste the output.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Fixture mode stays labelled as fixture in the UI; `recordedFrom` says testnet.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test` passes on the new fixtures.
3. `gitleaks` via `.orchestra/check.sh` finds nothing in the new files.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
Changing the fixture schema.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

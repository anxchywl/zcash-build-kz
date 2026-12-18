# Brief NN: (package name)

**Lane:** api | core | ui
**Executor:** Max | Askar | Nurs | Opus 5.5 session, medium | Codex (model)
**Branch:** `pkg/NN-name`, in its own worktree, cut from `main` at (commit)
**Depends on:** (other packages, or none)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
(Two or three sentences: what the user can do when this package is done, and which step of
the demo script it serves.)

## Context
(Only the facts the builder needs: data shapes, routes, existing components to reuse, the
decisions already made. Exact names. No history, no alternatives.)

## Files you own
Create or change only these:
- `path/to/file`
- `path/to/other`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
(Function signatures, routes, data shapes, tokens and components that other packages depend
on. Do not rename or change them.)

## Steps
1. (A concrete step with a file path.)
2. ...

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
(The Part C cases that touch this package, copied from `SPEC.md`, each with the expected
behaviour.)

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. (A command, and what it must print.)
3. (A flow step in the running app in the built-in browser, and its expected result.)
4. Empty, loading, error and success states work at 375 px and on desktop.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. Tests for the logic in this package pass: (command).

## Out of scope
(What not to build, even if it looks useful.)

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Do not push. Do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes in `.orchestra/codex-runs/<name>/report.md` or next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

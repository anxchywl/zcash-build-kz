# Brief ui-1-design-landing: Design system and landing

**Lane:** ui
**Executor:** Nurs
**Branch:** `pkg/ui-1-design-landing`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** none

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
The shared UI parts exist with the DESIGN.md tokens, and the landing page explains z402 in 10 seconds with the three lines of code and a way to try it. Demo steps 1 and 6.

## Context
- Tokens, type, radii, icons and components are listed in `.orchestra/DESIGN.md`. Replace the placeholder values in `globals.css`. Inter through `next/font/google` with `latin` and `cyrillic` subsets. Lucide is installed (`lucide-react`).
- Components in `src/components/ui/`: `Button`, `Field`, `Mono`, `Amount`, `Status`, `Timeline`, `Skeleton`, `ErrorNote`, `FixtureBanner` (text exactly "Fixture data, no payment was made"), `SourceLabel` (reads `GET /api/health`, "Live, testnet" in the header when the source is zecd). `Amount` takes integer zatoshi and uses `formatZec` from `@/lib/zcash`.
- `Timeline` props: `{ createdAt, seenAt, confirmedAt, servedAt, status, height }` (unix seconds); labels and seconds exactly as the DESIGN.md signature detail.
- Landing: title, one paragraph, the code snippet in `Mono`, primary button "Try a paid call" to `/try`, a link to `/dashboard`, and a short how-it-works list of the 4 steps. Page title and description in `layout.tsx`.
- Landing also carries three short sections, same content as the README (api-5 writes the wording, you lay it out): "Make your own route paid in 5 lines" with the code in `Mono`, the comparison table (z402 vs x402 on public chains vs other Zcash 402 work), and one cost line (the 10000 zat fee on a 100000 zat call, about 3 to 4 calls a minute from one 12-note wallet). Until api-5 has the wording, use the text in this brief.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/page.module.css`
- `src/components/ui/*`
- `src/features/landing/*`
- `tests/e2e/shell.spec.ts`
- `tests/unit/timeline.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
Component props above are what ui-2, ui-3 and ui-4 import from `@/components/ui`. Do not rename them after merge.

## Steps
1. Tokens in `globals.css`, light and dark.
2. Components with their states.
3. `Timeline` with unit tests for elapsed seconds and wrapping labels.
4. Landing page and layout metadata.
5. Update `tests/e2e/shell.spec.ts` for the new landing.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Layout: 375, 768, 1280, 1600 px; long words; dark mode designed, not inverted.
- Copy rules from CLAUDE.md: no dashes, no ellipsis, no exclamation marks, verbs on buttons.

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. The landing at 375 px and desktop, one screenshot each.
4. Empty, loading, error and success states work at 375, 768, 1280 and 1600 px in the built-in browser; keyboard only works; targets 44 px.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` and `npm run test:e2e` pass.

## Out of scope
The other screens.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

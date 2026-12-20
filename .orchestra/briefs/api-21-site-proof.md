# api-21-site-proof

From Max, Dec 20 ~16:10: the README says many things the site does not show. A judge who only opens the site should see them too. Push by 18:00 UTC+5, one item per commit, push after each. Freeze 20:00.

Short, plain copy taken from the README (do not invent claims; if the README and the code disagree, follow the code and tell the moderator). No new pages unless one item cannot fit; prefer sections on existing pages.

1. `/agents`: a section "What the agent will not pay", the same table as the README section of that name (other origin, redirect, over `--max-zat`, link differs from the 402, second payment for a paid call), with the one honest limit (a new address per call, so it cannot tell an allowed API changed address).
2. `/evidence`: "Check it yourself" with the one command `cd web && npm ci && npm run verify:judge`, what it checks, and a short real sample of its output (run it, paste real lines). Link to SECURITY.md and to the 83 official vectors (`web/fixtures/vectors/README.md`) on GitHub.
3. A "Privacy and trust" section, on `/evidence` or `/setup`, whichever fits: the README tables "What stays private and what still leaks" and "Who must be trusted, and for what", condensed; the masking of secrets before the model (the list of what is masked, the answer says how many); the viewing key for an auditor.
4. Landing: one line or link in the existing proof area that points to items 2 and 3. Do not touch `features/landing/hero/*` (another package animates the mascot there).

Files: `features/site-pages/*`, `features/agents/*`, `features/landing/Proof.tsx` or `content.ts` for item 4 only, `tests/e2e` for them. Not `features/landing/hero/*`, `features/try/*`, server code.
No names of other event entries anywhere.

Checks: typecheck, `npm test`, `npm run test:e2e`, `.orchestra/check.sh`, UI at 375 px and desktop in both themes in the built-in browser. Report with real output on `status/api`.

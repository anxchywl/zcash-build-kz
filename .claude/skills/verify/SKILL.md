---
name: verify
description: Run before reporting a package as done. Runs the brief's acceptance checks, the repo gate and the UI pass at 375 px and desktop, and writes the report with real output. Use when a builder thinks its brief is finished.
---

Prove the package works; never write "should work".

1. **Gate.** From the repo root: `bash .orchestra/check.sh`. It must print nothing and exit 0.
2. **Build.** In the app folder (name in `.orchestra/app_dir`): `npm run build`. Paste the
   last 10 lines.
3. **Acceptance.** Run every acceptance check in your brief, in order. Paste the real output
   of each, trimmed with `tail -20`.
4. **UI**, if the package has a screen: start the dev server, open it in the built-in
   browser, and walk your part of the demo at 375 px, 768 px, 1280 px and 1600 px. At each
   width, the layout must look deliberate, with no sideways scroll, cut text or stretched
   column, and the primary action must be easy to reach. Trigger the empty, loading, error
   and success states. Prefer page text; one screenshot per width at most. Reset the
   viewport to desktop.
5. **Scope.** `git diff --stat main...HEAD` lists only files from your brief.
6. **Report**, at most 150 words: what you built, each check with pass or fail, and anything
   left. If any check failed, fix it first or say plainly what still fails.

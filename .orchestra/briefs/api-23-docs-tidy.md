# api-23-docs-tidy

From Max, Dec 20 ~16:20: make the repo clean, readable and pretty for a judge; nothing duplicated, nothing a judge does not need. Push by 18:30 UTC+5, small commits, push after each. Freeze 20:00.

1. **README pass (421 lines).** Same facts, shorter and easier to scan: judge-first order (what it is, try it, check it, how it works, use it in your own API, privacy, testing, limits, disclosure). Remove repeats inside the README and anything said in full in `docs/*` or `SECURITY.md` (link instead). Keep every claim exact; do not add claims. Keep the `TODO(submission)` line, the moderator fills it.
2. **"Use it in your own API"** section: how to put `withPaywall` in front of a Next.js route, the files to copy (paywall, payments, lib/zcash), the settings it needs, a 10-line example from `src/app/api/summarize/route.ts`. Real file paths only.
3. **`ironwood`**: find where zecd 0.11.0-rc1 or librustzcash defines or names this pool (source or release notes on GitHub) and cite it in the README sentence that mentions it; if no source exists, keep the sentence honest as it is.
4. **`docs/`**: `docs/video.md` is our internal production plan, move it to `.orchestra/video.md` (fix links to it). Fold `docs/how-we-built-it.md` into the README disclosure section if it repeats it, else keep. `docs/threat-model.md` and `SECURITY.md`: no repeated tables; one links the other.
5. **`.orchestra/README.md`**, about 15 lines: what this folder is (how the team and AI agents worked: spec, design, briefs, board, research), that it is process material and not needed to run the app. Link it once from the README disclosure section.
6. Check every relative link in README, SECURITY.md and docs/ still resolves (script it, paste the result).

Files: `README.md`, `SECURITY.md`, `docs/*`, `.orchestra/README.md`, `.orchestra/video.md`. Not code, not `web/`, not BOARD or briefs. Never name other event entries.
Checks: `.orchestra/check.sh`, the link check, and the README renders well on GitHub. Report on `status/api` as a new section.

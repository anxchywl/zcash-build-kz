# ui lane status

Dec 19, 20:45 (UTC+5). The lane lead and its builders hit the usage limit; new work waits until it resets.

- Pushed: `ui-1-design-landing` at 69407e7, with main 62149f6 merged. Typecheck, 376 unit tests and check.sh pass.
- Not run on 69407e7: the local e2e suite. Please go by its CI. The run before it (f2d8eb2) had 134 passed, 2 failed, both the `/try` title check, which 69407e7 fixes.
- One line is outside the ui-1 brief: the title in `web/src/app/try/page.tsx:5`.
- `ui-3b-source-label`: nothing to merge, the dashboard files are identical to main. PR 5 can be closed.
- Not started: `pkg/ui-4b-shared`, waits for ui-1 on main. No `qa` pass has run yet.
- Open: a phone payment on `https://z402.anxchywl.dev/try`. Needs TAZ in Nurs's wallet.
- Question: timestamps are whole seconds, so the timeline shows "seen 4 s", not "3.8 s" as in DESIGN.md. Fine to keep?

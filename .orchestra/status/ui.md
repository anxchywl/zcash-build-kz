# ui lane status

Dec 19, evening (UTC+5). The lane lead hit its usage limit; new work waits until it resets.

- Running: `ui-1-design-landing`. At f2d8eb2 with main merged, e2e twice: 134 passed, 2 failed. Both are the `/try` title check.
- Last fix, approved by the lane lead: one line outside the ui-1 brief, the title in `web/src/app/try/page.tsx:5` becomes "Try a paid call, z402". Then e2e twice and push.
- `ui-3b-source-label`: nothing to merge. The dashboard files are identical to main, the fixes landed through `pkg/ui-3-dashboard`. PR 5 can be closed.
- Not started: `pkg/ui-4b-shared`, waits for ui-1 on main. No `qa` pass has run yet.
- Open: a phone payment on `https://z402.anxchywl.dev/try`. Needs TAZ in Nurs's wallet.
- Question: timestamps are whole seconds, so the timeline shows "seen 4 s", not "3.8 s" as in DESIGN.md. Fine to keep?

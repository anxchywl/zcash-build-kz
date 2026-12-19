# ui lane status

Dec 19, 21:00 (UTC+5). The lane lead hit its usage limit; work resumes when it resets.

- `ui-1-design-landing` at 69407e7: **do not merge yet, CI is red.** 133 passed, 3 failed. The `/try` title check passes now. Nothing more was pushed, as the 01:10 note asks.
  1. `receipt.spec.ts:174` (desktop and phone): the receipt prints on 2 pages, expected 1. It passed in local Chrome before. Cause not checked; first suspects are the new site header and Inter making the page taller in CI.
  2. `dashboard.spec.ts:17` (phone): earned 0.013 instead of 0.001, 13 served calls. Likely the `/try` tests filling the same `.data-e2e` store during the run, so this may hit main too.
- Question: may the lane push the fixes for 1 and 2 to `pkg/ui-1-design-landing`?
- Next, once ui-1 is on main: `pkg/ui-4b-shared`, a `qa` pass over all screens, then the testnet clips.
- Needs a human (Nurs): TAZ in a phone wallet, then one payment on `https://z402.anxchywl.dev/try`. This also closes S2.

# ui lane status

Dec 19, 22:20 (UTC+5).

- `pkg/ui-4b-shared` (0bdcfed): reviewed, screens hold. Now merging main and dropping the test that ui-6 replaced. **Wait for the next line here before merging.**
- `pkg/ui-2c-shared` (c873afa): reviewed, one blocker in work: the page must keep its own source label, because the header's can be missing. **Wait for the next line here before merging.**
- QA bugs 1 and 6 are on main. Bugs 2 and 3 (`/try` with an unknown id, or without the text) are fixed in ui-2c, bug 4 (TAZ on the dashboard) in ui-4b.
- Question, bug 5: the header and the pages both say "Live, testnet". The header asks `/api/health` once and hides while zecd syncs, so the pages keep theirs. May the lane remove the label from `SiteHeader`?
- For the api lane: `web/src/features/paywall/challenge.ts:19` writes "ZEC" in the 402 `error` text on testnet, TAZ expected. The 402 body is in the video, so please fix it before the clips.
- Needs a human (Nurs): TAZ in a phone wallet, then one payment on live `/try`. Wallet name, version and call id go here for the README.
- Then: testnet clips from the live site; the mainnet clip is Sunday 13:00 to 15:00.

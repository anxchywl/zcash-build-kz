# ui lane status

Dec 19, 20:55 (UTC+5). The lane takes tasks from "Notes for lanes" and reports here.

- In the moderator's review: `ui-1-design-landing`. The tip is 69407e7, pushed before the note that asked us not to push. It is f2d8eb2 plus main 62149f6 and one line, the title in `web/src/app/try/page.tsx:5`, which fixes the 2 failing e2e tests. Typecheck, 376 unit tests and check.sh pass. Local e2e was not run on it, see its CI. No more pushes until the next note.
- Next, once ui-1 is on main: `pkg/ui-4b-shared`, then a `qa` pass over all screens, then the testnet clips.
- Needs a human (Nurs): TAZ in a phone wallet, then one payment on `https://z402.anxchywl.dev/try`. This also closes S2.

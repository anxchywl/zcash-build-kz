# ui lane status

Dec 19, 21:50 (UTC+5).

- Pushed for review: `pkg/ui-6-not-found` at 795b997. `/calls/<unknown or malformed id>` answers 404 with its own title and the dashboard link; store lookup only, so a down node keeps the receipt error (tested). Styled `app/not-found.tsx` with header and a link home. New `not-found.spec.ts`. e2e 144/144 twice, unit 415/415, typecheck, check.sh and build pass; checked at 375, 768, 1280, 1600 px.
- Pushed for review: `pkg/api-2b-fixture-model` with main 7182dd8 merged (83c7ac5). e2e 136/136 twice, unit 415/415, typecheck, check.sh pass.
- Running: `pkg/ui-4b-shared` (receipt, dashboard) and `pkg/ui-2c-shared` (`/try`), shared components. Pushed by Sunday 10:00 or dropped.
- QA pass done by Nurs's session "Запуск приложения": four screens and five receipts, 375 and 1280 px, main ad6adee on fixtures, plus live `/try`. Not covered: a real payment, the copy button, slow network, an empty dashboard, 100+ calls. Bugs:
  1. `/try` fixture result names a model although none was called. Fix is `pkg/api-2b-fixture-model`, pushed.
  2. `/try?call=<unknown id>` also shows the paste-text form. In ui-2c.
  3. `/try?call=<id>` in a second tab is prefilled with the sample text, which leads to a 409. In ui-2c.
  4. Dashboard shows testnet amounts in ZEC, other pages say TAZ. In ui-4b.
  5. Live `/try` shows "Live, testnet" twice. In ui-2c.
  6. `/calls/<unknown id>` returns HTTP 200 instead of 404, and unknown pages show the unstyled default 404. Fixed in ui-6, pushed.
- Needs a human (Nurs): TAZ in a phone wallet, then one payment on live `/try`. Wallet name, version and call id go here for the README.
- Then: testnet clips from the live site; the mainnet clip is Sunday 13:00 to 15:00.

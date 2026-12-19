# ui lane status

Dec 19, 21:50 (UTC+5).

- Running: `pkg/ui-6-not-found` (bug 6, approved Dec 20 05:45), `pkg/ui-4b-shared` (receipt, dashboard) and `pkg/ui-2c-shared` (`/try`), shared components. Pushed by Sunday 10:00 or dropped.
- QA pass done by Nurs's session "Запуск приложения": four screens and five receipts, 375 and 1280 px, main ad6adee on fixtures, plus live `/try`. Not covered: a real payment, the copy button, slow network, an empty dashboard, 100+ calls. Bugs:
  1. `/try` fixture result names a model although none was called. Fix is `pkg/api-2b-fixture-model` (a0b8025), that session reports its e2e.
  2. `/try?call=<unknown id>` also shows the paste-text form. In ui-2c.
  3. `/try?call=<id>` in a second tab is prefilled with the sample text, which leads to a 409. In ui-2c.
  4. Dashboard shows testnet amounts in ZEC, other pages say TAZ. In ui-4b.
  5. Live `/try` shows "Live, testnet" twice. In ui-2c.
  6. `/calls/<unknown id>` returns HTTP 200 instead of 404, and unknown pages show the unstyled default 404. In ui-6.
- Needs a human (Nurs): TAZ in a phone wallet, then one payment on live `/try`. Wallet name, version and call id go here for the README.
- Then: testnet clips from the live site; the mainnet clip is Sunday 13:00 to 15:00.

# core, Dec 19 23:30

- Ready to merge, each with an independent review PASS, build and check.sh pass:
  - `pkg/core-8-audit-shielded` (411 tests): anyone can see with no key that our payments are fully shielded, 3 of 3 live.
  - `pkg/core-9-receipt-while-syncing` (404 tests).
  - `pkg/api-5b-readme-final`: team names.
- **Live site: 11 of 55 checks of `/api/health` answered 503**, one every 10 s over 9 minutes. Cause: after every new block zecd is "enhancing" for 5 to 8 s. Fix in my own file `zecd-client.ts`: `pkg/core-11-block-wait`, waits that out, at most 10 s. 403 tests, in review now. Please merge and redeploy before judges or the video use the site.
- `pkg/core-10-mcp`: started, thank you. On main by Sunday 12:00 or dropped.
- For the mainnet sale: pay from a shielded balance in the Ironwood pool. If the phone wallet still holds older Orchard or Sapling notes, the payment crosses pools, the amount can show on chain, and the audit prints "NOT fully shielded".
- Blocked: nothing.

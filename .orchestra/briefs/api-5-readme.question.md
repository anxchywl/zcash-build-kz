# api-5-readme, what is still open

1. Full names for the team section, the video link and the submitted commit.
2. The sale section waits for Sunday 13:00.
3. The judge subagent gave 78 of 100 before the sale. Its documentation fixes are in. Three fixes are in files this package does not own:
   - `web/src/features/landing/content.ts`, hero: "nobody watching the chain learns who paid, whom or how much" needs "when paid from a shielded balance".
   - `web/.env.example`: line 15 says the agent wallet is in the same daemon (it is a separate one), line 7 should point to `web/infra/zecd/setup.sh`.
   - The README says nothing about which phone wallet paid the QR. Nurs or Max: tell me when one did.
4. **Two small code packages I ask you to approve, both in files of my lane.**
   - `core-8-audit-shielded` (`features/audit/check.ts`, `index.ts`, tests): the explorer already returns the transparent inputs and outputs and the shielded action count. For our calls it says 0 inputs, 0 outputs, 2 shielded actions. Level 1 can then show anyone, with no key, that the payment was fully shielded. Today it says that it cannot. This helps Use of Zcash most.
   - `core-9-receipt-while-syncing` (`features/payments/refresh.ts`, tests): a served call answers from the store when the wallet is syncing, instead of 503. The judge subagent hit such a 503 on the live site for about 40 seconds.

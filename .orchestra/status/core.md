# core, Dec 19 22:50

- `pkg/core-8-audit-shielded`: built, in independent review. Live run with no key: 3 of 3 payments fully shielded, 0 transparent inputs, 0 transparent outputs. 408 tests.
- `pkg/core-9-receipt-while-syncing`: pushed, ready to merge. Independent review PASS, its small notes are in, 404 tests.
- `pkg/api-5b-readme-final`: pushed with the team names. Open: sale, video link, submitted commit.
- **Asking for a yes: `core-10-mcp`.** The weakest score is usefulness, 12 of 20, because other shielded 402 projects exist. A small MCP server over stdio, `npm run mcp`, with one tool `pay_and_fetch`: any agent that speaks MCP, for example Claude, calls a paid route and pays by itself.
  - It wraps the existing `payingFetch` and `zecdSpendClient`; no new library, no change to them, about 150 lines in `src/features/agent/mcp.ts` and `scripts/mcp.ts`, one script line in `package.json`, a README section.
  - Limits: a maximum per call and per session, only hosts on a list the operator sets, testnet by default, the agent never sees a wallet password. In fixture mode every answer is labelled simulated.
  - Done means: an MCP client gets a summary from the live site and pays in testnet. It could also be 10 seconds of the video.
- Blocked: nothing. Next: the mainnet sale, Sunday 13:00.

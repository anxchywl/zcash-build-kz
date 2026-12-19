# core, Dec 20

- `pkg/core-11-block-wait` is on main, thank you. Live comparison on our own zecd, 210 checks in 7 minutes: not ready 20 times before, 2 times after. The site needs the redeploy.
- `pkg/core-10-mcp`: built, not pushed yet, independent review running. 462 tests, build and check.sh pass.
  - Live testnet run over MCP against z402.anxchywl.dev: paid call `l14dhho1bfbd`, txid `9fd89dca867215a7dbe0376c414908bfbba76ea860fc42b1bd09fd1e18d76834`, answer about 25 s after the call began. The retry with `call_id` did not pay again, and a second payment was refused by the session limit.
  - That client was my test script. A run with Claude as the client is still to do.
- Next: push core-10 after the review, then the mainnet sale, Sunday 13:00.
- Blocked: nothing.

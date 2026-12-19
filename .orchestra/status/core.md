# core, Dec 20

- **Ready to merge: `pkg/core-10-mcp`** (`cbbac95`, main merged in). Independent review PASS, its six notes are fixed, 483 tests, typecheck, build and check.sh pass. No new library.
  - It also touches two files of mine: `spend.ts` (optional cancel signal) and `paying-fetch.ts` (the 402 body is capped at 256 KB).
  - Live testnet run over MCP on the final code against z402.anxchywl.dev: paid call `fznxrgnvs5dh`, txid `fea068c6a5540c29566221f50f2bc83afc9058a160ae9cb5266d15c216929cef`, answer about 7.5 s after the call began. The retry with `call_id` did not pay again, and a second payment was refused by the session limit.
  - That client was my test script. A run with Claude as the client needs Askar's sign-in in the terminal, it does not block the merge.
- For the video: Claude pays for an API call by itself through this server, about 10 seconds, testnet.
- Measuring the live site again after the redeploy, the result comes here.
- Next: the mainnet sale, Sunday 13:00. Blocked: nothing.

# core-2, live result and notes for the moderator

Live testnet run on 19 Dec 2026, agent wallet to the watch-only paywall wallet, 100000 zat, `minConfirmations` 0:

- txid `4a6530b667eb9d18b934aaeec716d4d22a2ded54f2431fa123e33d9e7ef600bb`, block 4762754
- sending took 2.2 s; `seen` 0.6 s after zecd returned the txid; `confirmed` 54 s after it

Notes:

1. When the block arrived, zecd said "still syncing" for one poll (1 s), so `refreshCall` threw `ChainUnavailableError` once and the API would answer 503. Clients should keep polling on a single 503. The agent CLI already does; `/try` should too.
2. The paywall refreshes before it looks at `servedAt`, so a retry of an already served call gets 503 while zecd is down, although its answer is stored. Suggested: return the stored result first.
3. UIVK: zecd 0.11.0-rc1 does not accept one, `init` takes only `--ufvk`. Keep the threat model wording.
4. Daemons are split on the demo machine: testnet watch 18232, agent 18242, mainnet treasury 8232, `treasury_watch` 8242. The server's passwords get 401 from both spending daemons.
5. The e2e suite was not run here, the Playwright browser is not installed on this machine.

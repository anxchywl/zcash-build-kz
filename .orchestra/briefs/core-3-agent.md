# Brief core-3-agent: SpendClient and payingFetch

**Lane:** core
**Executor:** Askar
**Branch:** `pkg/core-3-agent`, in its own worktree, cut from `main` after `docs: audit, pre-mortem and consistency pass`
**Depends on:** none (uses the frozen 402 shapes)

Read this brief and `.orchestra/SPEC.md`. For any screen, also read `.orchestra/DESIGN.md`. For edge cases, `.orchestra/STANDARDS.md` Part C.
Do not read the rest of the repository unless a file below points you there.

## Goal
An agent can call a z402 route and get the answer with no human: `npm run agent -- --text "..."` gets the 402, pays with a real testnet transaction and prints the summary. Demo step 2.

## Context
- zecd spending wallet `agent` in the same testnet daemon (`zecdAgentConfig()` in `src/lib/env.ts`). Send with `z_sendmany` from the wallet's account to `accepts[0].payTo` with `maxAmountRequired` and the hex memo, using shielded notes only with the strictest privacy policy zecd accepts (try `FullPrivacy`, report what zecd allows), then poll `z_getoperationstatus` until `success` (spike 1: an opid is not success). The ZIP-317 fee (`extra.feeHintZat`, 10000 zat) comes on top.
- A wallet with one note can pay only once every few blocks, because change needs 3 or 4 confirmations (spike 1). `npm run agent -- --split 12` sends one `z_sendmany` with 12 outputs to fresh addresses of the same wallet so calls can run back to back.
- `payingFetch(url, init, { spend, maxZat, pollMs?, timeoutMs? })`: send the request; on 402 parse `PaymentChallengeSchema`, refuse if `maxAmountRequired + feeHintZat > maxZat` or the network does not match, pay once, then retry with header `x-payment` (base64url `PaymentPayload` with the callId) every `pollMs` (default 2000) until 200, 409 or 410, or `timeoutMs` (default 120000). Never pays twice for one callId.
- The CLI runs with `tsx` (already installed; `npm run agent` is in `package.json`), so `@/` imports work. Do not edit `package.json`.
- Fixture mode: with `CHAIN_SOURCE=fixture`, `npm run agent` runs the whole loop against the stub routes (402, a simulated pay with no zecd call, 200) so a judge sees the protocol in a minute. Every line it prints in this mode starts with `simulated, no payment was made:` and the summary line repeats it. It never prints a txid in this mode.
- The CLI prints each step on one line: spendable notes, challenge, paid txid, seen after N s (or confirmed at block N), the output, the receipt URL.

## Files you own
Create or change only these (paths under `web/` unless they start with `.`):
- `src/features/agent/index.ts`
- `src/features/agent/spend.ts`
- `src/features/agent/paying-fetch.ts`
- `scripts/agent.ts`
- `tests/unit/paying-fetch.test.ts`

If you need to change a file not on this list, stop and ask the moderator.

## Interfaces to respect
HTTP shapes in `src/features/paywall/schema.ts` (frozen) and `fixtures/api/*.json`. Header name `PAYMENT_HEADER` (`x-payment`), its value base64url of `PaymentPayloadSchema` JSON. The 402 body is x402: payment fields live in `accepts[0]` (`payTo`, `maxAmountRequired`) and `accepts[0].extra` (`callId`, `uri`, `memo`, `feeHintZat`, `status`, `missingZat`, `statusUrl`). Import only from `@/features/paywall` and `@/features/payments` index files. `SpendClient.send({ address, amountZat, memo }): Promise<{ txid }>` and `payingFetch` as in SPEC.md.

## Steps
1. Write `spend.ts`: `zecdSpendClient(cfg)` over JSON-RPC with Basic auth, `z_sendmany` and `z_getoperationstatus`, errors as `ChainRpcError`.
2. Write `paying-fetch.ts` with the rules above and an injectable `fetch` for tests.
3. Write `scripts/agent.ts`: args `--url` (default `http://localhost:3000/api/summarize`), `--text`, `--max-zat` (default 200000), `--split <n>`, `--dry-run`.
4. Tests with a fake fetch and fake SpendClient: pays once, refuses over `maxZat`, refuses network mismatch, stops on 410, times out cleanly.
5. Fixture loop with a test that asserts every output line carries the simulated label.
6. Run it against the stub route on main (fixtures) and, once api-3 lands, against testnet.

Every step must be verifiable. Never "improve", "clean up" or "make it nice".

## Edge cases to cover
- Agent wallet empty: clear error naming the faucet, no retry loop.
- No spendable note (change unconfirmed): before paying, print the spendable note count; if 0, wait for one (up to `timeoutMs`) and say so, never fail mid-demo; if it times out, suggest `--split 12`.
- Only transparent funds: refuses, says to shield first.
- Price over `maxZat`: refuses before paying.
- Opid failure: prints the zecd error and stops.
- Network mismatch: mainnet address on testnet refused (`checkAddress`).

## Acceptance checks
Run each one and paste the real output in your report.
1. `npm run build` passes.
2. `npm test -- paying-fetch` passes.
3. `npm run agent -- --text "hello" --dry-run` against `npm run dev` on main prints the fixture challenge and stops before paying. Add the `--dry-run` flag.
5. `.orchestra/check.sh` exits 0 (secrets, copy rules, typecheck).
6. `npm test` passes, including the new tests named above.

## Out of scope
An MCP server (nice-to-have 1, separate brief later). Holding keys anywhere but zecd.

## When you are done
- Commit on your branch in small conventional commits (`feat:`, `fix:`): lowercase,
  imperative, subject only. Push the branch; do not merge.
- Report in at most 150 words: what you built, the check outputs, and anything left. Put
  longer notes next to the brief.
- Stop and ask the moderator instead of guessing if a step conflicts with `SPEC.md`, an
  interface, or a file you do not own.

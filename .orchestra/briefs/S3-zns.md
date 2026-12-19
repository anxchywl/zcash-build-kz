# Brief S3: ZNS spike (resolve a Zcash Name, pay it)

**Lane:** ui
**Executor:** Codex GPT-6.2 Sol, high, for steps 1 to 4; Nurs for step 5 (the payment) after S2
**Branch:** `spike/S3-zns`, in its own worktree, cut from `main`
**Depends on:** none for steps 1 to 4. Step 5 needs a funded testnet wallet (Nurs's Zingo from S2).
**Timebox:** 45 minutes.

Read only this brief. No product code; this is a spike. Do not read the rest of the repository.

## Goal
Prove that we can resolve a testnet Zcash Name to a unified address from TypeScript, learn what the lookup leaks, check what Zcash.me returns, and build a ZIP-321 link to that name's address. This decides whether options that use names (pay by name, Zingo challenge) are real on testnet.

## Facts you need (checked 19 Dec 2026)
- Package: `zcashname-sdk` **0.19.0**. Trap: npm `zns-sdk` is an unrelated EVM project. Do not install it.
- Resolve: `new ZNS({ network: "testnet" }).resolveName("almatymeetup")` returns `{ name, address, txid, height, lastAction, expiresAt }`. `almatymeetup` resolved to a `utest1` address in about 570 ms on 19 Dec.
- `resolveName` downloads the whole name list and matches locally, so the queried name is not sent to the server. Confirm this by logging the network requests.
- Raw JSON-RPC alternative: `POST https://light.zcash.me/zns-testnet` with `{"method":"resolve","params":{"query":"alice"}}`. Other methods: `listings`, `events`, `status`. Mainnet: `https://main.zcashnames.com`, fallback `https://light.zcash.me/zns-mainnet`.
- Registration has no write API: pay the treasury (address from `status`) with memo `ZNS:claim:<term>:<name>:<ua>`. The SDK has `buildClaimMemo` and `buildZip321Uri`. Testnet site: https://testnet.zcashnames.com/
- Zcash.me: `GET https://zcash.me/api/lookup/<username>` returns `username`, `address`, `address_verified`, `zns_active`, `bio`, `links`. **Mainnet only** (`u1...` addresses). Unknown names return `{"error":"not_found"}`.
- ZIP-321 URI: `zcash:<utest1>?amount=0.0001&memo=<base64url no padding>`; memo max 512 bytes.

## Steps
1. In `.orchestra/research/spike-3/`, a Node script `resolve.mjs <name>` that resolves with `zcashname-sdk` on testnet and prints the record and the time taken. Try `almatymeetup` and one name that does not exist.
2. Log every HTTP request the SDK makes during `resolveName` (URL, method, size). State whether the queried name appears in any request.
3. Call the raw JSON-RPC `resolve` and `status` and compare with step 1. Record the testnet treasury address and the claim memo format from `buildClaimMemo`.
4. Call Zcash.me lookup for `julian`, `test` and a random name. Record the response shape and whether any field links a name to a testnet address.
5. (Nurs) Build a ZIP-321 URI to the resolved `almatymeetup` address with `buildZip321Uri` or the S2 script, pay 0.0001 TAZ from Zingo testnet, and record the txid.

## Acceptance checks
1. Result file has, per step, the exact command, trimmed output and timings.
2. A short "what leaks" paragraph: what the ZNS indexer and Zcash.me learn from each call.
3. `.orchestra/check.sh` exits 0 on your branch.
4. `git diff --stat main...spike/S3-zns` shows only the files below.

## Files you own
- `.orchestra/research/spike-3.md`
- `.orchestra/research/spike-3/` (scripts, `package.json`)

## Out of scope
Registering a name, any UI, Zingo source code, Nym.

## When you are done
- Commit on your branch (`docs: spike 3 zns results`), push the branch. Do not merge.
- Report in at most 150 words: does resolve work on testnet, what leaks, does Zcash.me help on testnet.

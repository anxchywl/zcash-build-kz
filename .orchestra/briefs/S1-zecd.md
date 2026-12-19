# Brief S1: zecd spike (chain access, watch-only, memos, restart)

**Lane:** core
**Executor:** Askar (fresh Opus 5.5 session, medium)
**Branch:** `spike/S1-zecd`, in its own worktree, cut from `main`
**Depends on:** none. Needed by every idea on the shortlist.
**Timebox:** 45 minutes of work, hard stop at 60. A dead path is a result: write it down and stop.

Read only this brief. No product code; this is a spike. Do not read the rest of the repository.

## Goal
Prove, with exact commands, that we can run zecd in Docker against public testnet, receive TAZ, watch the same wallet from a viewing key only, read memos, send memo-only commitments back to back, and survive a restart. The result decides the stack for every option.

## Facts you need (checked 19 Dec 2026)
- NU8 is active on testnet (activation height 4,726,000; tip about 4,760,000 on 19 Dec). Pre-NU8 tools build transactions nodes reject. Use **zecd 0.11.0-rc1 only**: Docker image `ghcr.io/zecrocks/zecd:0.11.0-rc1` (amd64 and arm64). zecd 0.10.x is broken after NU8.
- Docs: https://zecd.org/ (watch-only guide, configuration, compatibility page). Check exact flags there; the commands below are the shape, not guaranteed syntax.
- Light mode, no full node: `server = "https://testnet.zec.rocks:443"`, `network = "test"`. Second endpoint `zcash.mysideoftheweb.com:19067` is about 7,800 blocks stale: do not use. `lightwalletd.testnet.electriccoin.co` is dead.
- RPC is Bitcoin Core style JSON-RPC, per wallet at `/wallet/<name>`. Useful calls: `getnewaddress`, `listtransactions` (returns `memo` hex and `memoStr`), `gettransaction`, `z_sendmany`, `sendtoaddress` (hex memo as last param), zero-value memo-only sends are supported. Health: `/readyz` returns 503 until memo backfill ends, then 200.
- Unified addresses only (`utest1...`, Ironwood/Orchard receiver). Never Sapling.
- Create wallets with birthday at the current tip and write the birthday down; pass it on every UFVK import, or the scan walks millions of blocks.
- Faucets: https://fauzec.com (1 TAZ per address per 24 h; also limited per /24 subnet; has an API `POST /api/v1/claim {network, address}`) and https://faucet.testnet.valargroup.dev (0.125 TAZ per IP per 24 h, web only).
- Testnet blocks average about 25 s, very uneven. One confirmation is enough for the spike.
- Spending wallets lock change until it confirms. Back-to-back sends need several notes: send to yourself a few times first.
- Bind the RPC to localhost only. Keep the zecd datadir **outside the repo**, for example `~/zecd-spike/`. Seeds, `identity.txt`, RPC passwords and the UFVK never go into git, the result file or the chat.

## Steps
1. Start Docker Desktop. `docker run` zecd 0.11.0-rc1 in light mode against testnet.zec.rocks and print chain info. Record the height.
2. `zecd init` a spending wallet `notary` with birthday at tip. Get a `utest1` address. Claim TAZ from fauzec and valargroup. Time until the balance shows after 1 block.
3. Export its UFVK. `init --ufvk` a second, watch-only wallet `watch` with the same birthday. Send 0.001 TAZ with a text memo to the `notary` address from the `notary` wallet itself (or from any other wallet you have). Confirm the payment and `memoStr` appear in `watch`'s `listtransactions`. Record time to "seen" (0-conf) and to "confirmed".
4. Send a memo-only commitment: zero-value or tiny `z_sendmany` from `notary` to its own address with memo `v1:` plus a 64-hex SHA-256 of any file. Read it back by txid with `gettransaction`.
5. Split notes (send to self 3 to 4 times, wait for confirmation), then send 3 commitments back to back. Record whether any stalled on change lock.
6. Kill and restart the zecd container. Time until `/readyz` is 200 and the wallets list the same transactions.
7. Record a fixtures sample: the JSON of one `listtransactions` entry with a memo and one `getnewaddress` reply, with addresses kept (testnet, public) but nothing secret.

## Acceptance checks
1. Each step above has the exact command that worked and its relevant output (trimmed) in the result file.
2. Timings recorded: balance after faucet, watch-only seen and confirmed, readyz after restart.
3. `.orchestra/check.sh` exits 0 on your branch (secret scan).
4. `git diff --stat main...spike/S1-zecd` shows only the files below.

## Files you own
- `.orchestra/research/spike-1.md` (the result)
- `.orchestra/research/spike-1/` (optional: `compose.yml`, `zecd.toml` template with placeholders, small scripts, the fixtures sample)

## Out of scope
Any Next.js code, any UI, ZNS, ZIP-321 QR (that is S2 and S3). Do not debug zecd internals: if step 1 or 3 fails after two honest tries, write what failed and stop; the fallback is `zcash-devtool` and the moderator decides.

## When you are done
- Commit on your branch (`docs: spike 1 zecd results`), push the branch. Do not merge.
- Report in at most 150 words: works or not per step, timings, the one thing that surprised you.

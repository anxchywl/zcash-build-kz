# Spike 1: zecd on testnet

Result: every step works. zecd 0.11.0-rc1 in Docker, light mode against `testnet.zec.rocks`, is good enough to be the chain module for all shortlisted options.

Run on 19 Dec 2026, 04:30 to 04:55 (UTC+5), macOS arm64, Docker through Colima (no Docker Desktop on this machine; the image runs the same). Datadir `~/zecd-spike/`, outside the repo. Files next to this one: `spike-1/compose.yml`, `spike-1/zecd.toml.example`, `spike-1/z.sh` (one-shot CLI), `spike-1/rpc.sh` (JSON-RPC call), two fixtures.

## Summary

| Step | Works | Number |
|---|---|---|
| 1 chain info through Docker | yes | tip 4760528, round trip 1.2 s |
| 2 wallet, address, faucet | yes, valargroup only | seen in 5 s, 1 conf in 52 s, spendable after 10 conf (3 min 56 s) |
| 3 watch-only from UFVK sees payment and memo | yes | 0-conf with `memoStr` in 3 s, 1 conf in 52 s |
| 4 zero-value memo-only commitment | yes | built and broadcast in under 6 s, fee 0.0001 TAZ |
| 5 three commitments back to back | yes, no stall | 3 sends accepted in 11 s, all mined in one block |
| 6 kill and restart | yes | `/readyz` 200 after 6 s, same 19 history entries |
| 7 fixtures | yes | `spike-1/fixture-*.json` |

## What surprised us

1. **fauzec.com pays on a stale chain.** Its API answered `accepted` with a txid and later `confirmed` at height 4752707, while the real tip was 4760547. The TAZ never arrived. Use https://faucet.testnet.valargroup.dev only (0.125 TAZ per IP per day, web form, no captcha at the time).
2. **Received funds are spendable only after 10 confirmations** (about 4 minutes), per the ZIP-315 default for untrusted notes. Our own change is spendable after 3 or 4 confirmations (about 100 s). "Seen" and "confirmed" are fast; "spendable" is not. The product must not need to spend what it just received.
3. One daemon serves the spending wallet and the watch-only wallet together, at `/wallet/notary` and `/wallet/watch`. No second container is needed for the watcher.
4. `getbalance` prints zero as `0E-8`. Parse amounts as numbers, never compare strings.
5. The watch-only wallet accepts `z_sendmany` and returns an opid; the refusal comes later in `z_getoperationstatus`. Do not treat an opid as success.

## Step 1: chain info

```
docker run --rm ghcr.io/zecrocks/zecd:0.11.0-rc1 --testnet --server https://testnet.zec.rocks:443 chain-info
```
```
OK: reachable, chain matches, consensus rules understood
server            lightwalletd testnet.zec.rocks:443 (tls=true)
network           test
tip height        4760528
birthday for new  4760428
branch id         42e13092
round trip        1190 ms
```

## Step 2: spending wallet and TAZ

`z.sh` wraps `docker run --rm -v ~/zecd-spike/data:/var/lib/zecd <image> --datadir /var/lib/zecd --testnet --server https://testnet.zec.rocks:443 "$@"`.

```
./z.sh init --wallet notary > notary-init-SECRET.txt 2> notary-init.err   # mnemonic goes to a 0600 file, never to the terminal
```
```
Wallet 'notary' initialized at /var/lib/zecd/notary
```
Birthday 4760428 (from `/readyz`). Then the config and `docker compose up -d` (see `spike-1/`), and:

```
./rpc.sh notary getnewaddress
{"error":null,"id":"s","result":"utest1h5dsqh26ej5lt6uy8kh6unnc7rrfzzwfr3uk24l4y0wesfct24jrxyul725exuecgq823hvpkzy00u3gyvll823ncgp06vdlasw3dp4c"}
```

Faucets:
- fauzec: `curl -s -X POST https://fauzec.com/api/v1/claim -H 'content-type: application/json' --data '{"network":"testnet","address":"<utest1...>"}'` returned `"outcome":"accepted"`; status at `GET /api/v1/status/testnet/<request_id>` said `confirmed_height 4752707`. Nothing arrived in 12 minutes. Dead for our purposes.
- valargroup web form: sent 0.125 TAZ, txid `27170ebe12dfeeaaa6853e36c7b15f0785fbae034a9f9d79eb398fa8cb5531ef`.

Timeline (UTC): sent 23:42:55, `listtransactions` shows it at 0 conf by 23:43:00, 1 conf at 23:43:47, `getbalance` 0.125 at 23:46:51 (10 conf).

## Step 3: watch-only wallet

```
./z.sh export-ufvk --wallet notary > ufvk-SECRET.txt
./z.sh init --wallet watch --ufvk "$(tr -d '\n' < ufvk-SECRET.txt)" --birthday 4760400
```
```
Wallet 'watch' initialized at /var/lib/zecd/watch
Watch-only wallet (imported UFVK): balances, history, and addresses are available; spending and wallet-encryption RPCs are disabled.
```
Both `init` calls must run while the daemon is stopped (datadir lock); `export-ufvk` works any time.

Payment with a text memo, notary to its own address (memo is hex):
```
./rpc.sh notary z_sendmany '["<addr>",[{"address":"<addr>","amount":0.001,"memo":"<hex of: spike-1 hello from notary>"}]]'
./rpc.sh notary z_getoperationstatus '[["opid-..."]]'    # executing, then success with txid after 3 s
./rpc.sh watch listtransactions
```
```
{"txid":"55b326391b45...","category":"receive","amount":0.00100000,"confirmations":0,"memoStr":"spike-1 hello from notary"}
```
Sent 23:47:04, in `watch` with `memoStr` at 0 conf by 23:47:11 (first poll), 1 conf at 23:47:56.

## Step 4: memo-only commitment

```
./rpc.sh notary z_sendmany '["<addr>",[{"address":"<addr>","amount":0,"memo":"<hex of: v1:<sha256>>"}]]'
./rpc.sh notary gettransaction '["013f95dbee72408b42a89edb3568e479f6d572c9bc69717e00251b286eccc784"]'
```
```
"amount":0E-8,"fee":-0.00010000, ... "memoStr":"v1:eef26a518cb505c759b32a2fc638c31885562c8139daf338a92ec87b74827db5","pool":"ironwood"
```
Zero-value outputs are accepted. Cost per commitment: the 0.0001 TAZ fee.

## Step 5: back-to-back sends

Split first: one `z_sendmany` with four outputs of 0.02 to four fresh `getnewaddress` addresses (a repeated address in one call is refused by default). After 4 confirmations `listunspent` showed five notes: `[0.04465, 0.02, 0.02, 0.02, 0.02]`.

Then the step 4 commitment plus three more with no pause between calls:
```
{"status":"success","txid":"a98877796beda628...","secs":0}
{"status":"success","txid":"99ae4d4177c16e1b...","secs":1}
{"status":"success","txid":"da45b3cc3bc4aecd...","secs":2}
```
None stalled. All three were mined in block 4760573, the earlier one in 4760572. Rule of thumb: one spendable note per send in flight; a wallet with N notes takes N sends per 3 or 4 blocks.

## Step 6: restart

```
docker compose kill -s SIGKILL && docker compose up -d
```
`/readyz` returned 200 after 6 s. `listtransactions "*" 50` gave 19 entries in both wallets before and after.

## Step 7: fixtures

- `spike-1/fixture-listtransactions-entry.json`: a `receive` entry with `memo` and `memoStr`.
- `spike-1/fixture-getnewaddress.json`: the `getnewaddress` reply.

## Notes for the chain module

- Auth: `[rpc] user` plus `password_file` in the datadir; compose publishes 18232 and 9233 on 127.0.0.1 only.
- `listtransactions` returns one `send` and one `receive` entry for a self-payment, and one entry per output. Filter on `category == "receive"`.
- Detection can use the 0-conf entry (seconds) and then `confirmations >= 1`. Block time in this run was 20 to 50 s.
- The image has no shell; run CLI subcommands as one-shot containers against the same volume, with the daemon stopped for `init`.
- Not tested: a second zecd process holding only the UFVK on another machine, wallets other than zecd as the payer (that is S2).

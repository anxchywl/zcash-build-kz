# The mainnet sale: steps for Max

Rehearsed on my Mac on Dec 19 against main and an empty mainnet watch wallet, nothing sent: health on mainnet, a 402 for 0.003 ZEC, the top-up plan. The docker lines below are written from `compose.yml` and `setup.sh` and have not run on your server, so check the names with `docker ps` and `docker network ls`.

## Two settings that would stop the top-up

1. **`TOPUP_THRESHOLD_CENTS`.** The default is 200. With more than 2 USD on the Overpay balance the command says "nothing to do" and exits. Set it above the balance for this run, for example `100000`. I will say so in the README.
2. **`PRICE_ZAT`.** The default, 0.001 ZEC, is about 0.66 USD, and the top-up refuses anything under 1 USD after the fee. Use `300000` (0.003 ZEC, about 1.99 USD at 664 USD). It works while ZEC is above 345 USD. You need 0.0031 ZEC with the fee, in one pool (Ironwood).

Leave the live testnet site as it is. The sale gets its own container, its own store (`DATA_DIR=.data/sale`, git-ignored) and no new build, because a build would replace the files the live site runs from.

**No redeploy of the live site from step 1 to the end of step 4:** it replaces the files that both sale containers run from.

## 1. The sale gateway

From `web/` on the server:

```bash
docker run -d --name z402-sale --env-file "$Z402_VARS" -v "$PWD":/app -w /app -p 127.0.0.1:3031:3000 \
  --network z402-zecd-treasury_watch_default \
  -e ZCASH_NETWORK=main -e CHAIN_SOURCE=zecd -e OVERPAY_SOURCE=live -e PRICE_ZAT=300000 -e DATA_DIR=.data/sale \
  -e ZECD_MAIN_WATCH_RPC_URL=http://z402-zecd-treasury_watch-zecd-1:18232 \
  -e ZECD_MAIN_HEALTH_URL=http://z402-zecd-treasury_watch-zecd-1:9233 \
  node:22-bookworm-slim npm run start -- -p 3000
```

`docker run --env-file` keeps quotes as part of a value, while compose removes them. If a value in the variables file is in quotes, use a copy without them. `Z402_VARS` must hold `ZECD_MAIN_WATCH_RPC_USER` and `ZECD_MAIN_WATCH_RPC_PASSWORD`. Tunnel from your laptop: `ssh -L 3031:127.0.0.1:3031 <server>`. Check that `http://localhost:3031/api/health` says `"network":"main"` and `"ready":true`, and that `/try` says "Live, mainnet" and 0.003 ZEC.

## 2. Pay one call

Start the recording. Open `http://localhost:3031/try`, scan the QR, pay from your shielded wallet. Note the call id. Wait for the summary: an unserved call cannot fund a top-up.

## 3. The top-up, after 10 confirmations (about 13 minutes)

A separate container, because only this one may reach the treasury daemon:

```bash
export ZECD_MAIN_RPC_PASSWORD="$(tr -d '\r\n' < <treasury folder>/rpcpass.txt)"
docker run -d --name z402-topup --env-file "$Z402_VARS" -v "$PWD":/app -w /app \
  --network z402-zecd-treasury_watch_default \
  -e ZCASH_NETWORK=main -e CHAIN_SOURCE=zecd -e OVERPAY_SOURCE=live -e DATA_DIR=.data/sale -e TOPUP_THRESHOLD_CENTS=100000 \
  -e ZECD_MAIN_WATCH_RPC_URL=http://z402-zecd-treasury_watch-zecd-1:18232 \
  -e ZECD_MAIN_HEALTH_URL=http://z402-zecd-treasury_watch-zecd-1:9233 \
  -e ZECD_MAIN_RPC_URL=http://z402-zecd-treasury-zecd-1:18232 -e ZECD_MAIN_RPC_USER=z402-treasury -e ZECD_MAIN_RPC_PASSWORD \
  node:22-bookworm-slim sleep infinity
unset ZECD_MAIN_RPC_PASSWORD
docker network connect z402-zecd-treasury_default z402-topup
docker exec z402-topup npm run -s topup -- --from-calls <callId>
```

This shows the plan and pays nothing. "waiting for confirmations" means run it again later. When the amount and the address look right, you send it, on camera:

```bash
docker exec z402-topup npm run -s topup -- --from-calls <callId> --send
```

If it says the result is unknown, do not send again. Follow the steps it prints.

## 4. Evidence

Once both transactions are mined:

```bash
cp ../docs/evidence.json evidence.json
docker exec z402-topup npm run -s evidence -- --calls <callId> --file evidence.json
mv evidence.json ../docs/evidence.json
docker rm -f z402-topup z402-sale
```

Commit `docs/evidence.json`. I then fill the README sale section and `docs/evidence.md`, and run `npm run audit:payments`. It must say "fully shielded" for both.

**Try steps 1 and 3 up to the plan before you pay.** Step 3 with `--manual` in place of `--from-calls <callId>`, and without `--send`, shows a plan without a sale.

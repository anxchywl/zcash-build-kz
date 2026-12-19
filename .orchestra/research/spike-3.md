# S3 ZNS spike

Live testnet probes on 19 December 2026 with Node v22.22.3 and [zcashname-sdk 0.19.0](https://www.npmjs.com/package/zcashname-sdk/v/0.19.0). `almatymeetup` resolved to a testnet unified address. Zcash.me returned mainnet addresses for the successful profile lookups. The ZIP-321 URI is ready for Nurs's wallet test.

## 1. Resolve on testnet

```sh
cd .orchestra/research/spike-3
npm ci --ignore-scripts --no-audit --no-fund
node resolve.mjs almatymeetup
node resolve.mjs s3missing7f29c0ba
```

```text
added 2 packages in 228ms

{
  "name": "almatymeetup",
  "elapsedMs": 5883.48,
  "record": {
    "name": "almatymeetup",
    "address": "utest1ht8rwfa5jrac5j3yth40n64wlfhm45xnyxhnfgtxv2a6cz2yd3k0cpsupj83qael3zhm7avqtjcrrxkcm378p6xfd5jqav2hzs9d67sc",
    "txid": "97de0167b6a57471a73c8d2330143183e62cd6133d0a29d0d985ebcbb391042a",
    "height": 4756701,
    "lastAction": "claim",
    "expiresAt": "1829098142"
  }
}

{
  "name": "s3missing7f29c0ba",
  "elapsedMs": 510.34,
  "record": null
}
```

Each command starts a new SDK client. The lookup timing includes startup, the initial list download and tracing overhead. A second cold lookup of `almatymeetup` took 492.71 ms, as shown in step 5.

## 2. Trace both SDK calls

The same commands logged one outbound SDK request each, including the initial download started by the constructor. The request and response sizes count body bytes. The response size is measured after HTTP content decoding.

```text
{"method":"POST","url":"https://light.zcash.me/zns-testnet","requestBodyBytes":55,"requestBody":"{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"resolve\",\"params\":{}}","queriedNameInRequest":false,"status":200,"redirected":false,"responseBodyBytes":3453,"elapsedMs":5852.03}
{"method":"POST","url":"https://light.zcash.me/zns-testnet","requestBodyBytes":55,"requestBody":"{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"resolve\",\"params\":{}}","queriedNameInRequest":false,"status":200,"redirected":false,"responseBodyBytes":3453,"elapsedMs":478.17}
```

Both requests were identical. The POST uses `resolve` with empty params to download the registry, and `resolveName` matches the name in memory. The SDK refreshes the list every 30 seconds while the client stays alive. Each CLI run exited after its first request.

## 3. Raw JSON-RPC and claim memo

```sh
curl -sS --max-time 20 -w '%{stderr}HTTP %{http_code} %{time_total}s %{size_download} bytes\n' -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":1,"method":"resolve","params":{"query":"almatymeetup"}}' https://light.zcash.me/zns-testnet
curl -sS --max-time 20 -w '%{stderr}HTTP %{http_code} %{time_total}s %{size_download} bytes\n' -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":1,"method":"resolve","params":{"query":"s3missing7f29c0ba"}}' https://light.zcash.me/zns-testnet
curl -sS --max-time 20 -w '%{stderr}HTTP %{http_code} %{time_total}s %{size_download} bytes\n' -H 'content-type: application/json' --data '{"jsonrpc":"2.0","id":1,"method":"status","params":{}}' https://light.zcash.me/zns-testnet | jq -c '{jsonrpc, id, result: (.result | {synced, synced_height, treasury_address})}'
```

```text
HTTP 200 0.606757s 319 bytes
{"jsonrpc":"2.0","id":1,"result":{"name":"almatymeetup","address":"utest1ht8rwfa5jrac5j3yth40n64wlfhm45xnyxhnfgtxv2a6cz2yd3k0cpsupj83qael3zhm7avqtjcrrxkcm378p6xfd5jqav2hzs9d67sc","txid":"97de0167b6a57471a73c8d2330143183e62cd6133d0a29d0d985ebcbb391042a","height":4756701,"last_action":"claim","expires_at":"1829098142"}}

HTTP 200 2.240216s 38 bytes
{"jsonrpc":"2.0","id":1,"result":null}

HTTP 200 0.654971s 808 bytes
{"jsonrpc":"2.0","id":1,"result":{"synced":true,"synced_height":4760219,"treasury_address":"utest1tquw9k9qlsphhf30tau2qh758vfvf7xkvjea3rlc5mj4cjscgzfzgjeafjnl7r8tvv0akq3v2ze5q0azf4lnd4vf7kusrfensdsrr7tsgruvuqk0dv0hepnrk0pzgz3fj0mxc0lr29yf65nkwvw74gzep4792rkqa769lxl0sua09s0r"}}
```

The raw lookup and SDK agreed on all record values and on the missing name. The raw response uses snake_case for `last_action` and `expires_at`. The treasury address in `status` is shown in full.

The abbreviated request in the brief returned a JSON-RPC parse error. Use the full envelope above.

```sh
curl -sS --max-time 20 -w '\nHTTP %{http_code} %{time_total}s downloaded=%{size_download}B\n' -H 'content-type: application/json' --data '{"method":"resolve","params":{"query":"almatymeetup"}}' https://light.zcash.me/zns-testnet
```

```text
{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}
HTTP 200 2.900671s downloaded=75B
```

From the spike directory, `buildClaimMemo` produced the format `ZNS:claim:<term>:<name>:<ua>`. The one-year term encodes as `1y`.

```sh
node --input-type=module -e 'import { buildClaimMemo } from "zcashname-sdk"; const start = performance.now(); console.log(buildClaimMemo({ term: { years: 1 }, name: "almatymeetup", ua: process.argv[1] })); console.log(`${(performance.now() - start).toFixed(2)} ms`);' utest1ht8rwfa5jrac5j3yth40n64wlfhm45xnyxhnfgtxv2a6cz2yd3k0cpsupj83qael3zhm7avqtjcrrxkcm378p6xfd5jqav2hzs9d67sc
```

```text
ZNS:claim:1y:almatymeetup:utest1ht8rwfa5jrac5j3yth40n64wlfhm45xnyxhnfgtxv2a6cz2yd3k0cpsupj83qael3zhm7avqtjcrrxkcm378p6xfd5jqav2hzs9d67sc
4.93 ms
```

## 4. Zcash.me profile lookup

```sh
for name in julian test s3missing7f29c0ba almatymeetup; do
  printf '%s\n' "$name"
  curl -sS --max-time 20 -w '%{stderr}HTTP %{http_code} %{time_total}s %{size_download} bytes\n' "https://zcash.me/api/lookup/$name" |
    jq -c 'if has("error") then . else {fields: keys, username, addressPrefix: (.address | if type == "string" then split("1")[0] + "1" else . end), address_verified, zns_active, bioType: (.bio | type), linksType: (.links | type), hasTestnetAddress: any(.. | strings; test("utest1[0-9a-z]{20,}"; "i"))} end'
done
```

```text
julian
HTTP 200 3.397716s 368 bytes
{"fields":["address","address_verified","bio","display_name","last_verified_at","links","location","profile_image_url","username","zns_active"],"username":"julian-1782","addressPrefix":"u1","address_verified":false,"zns_active":false,"bioType":"null","linksType":"array","hasTestnetAddress":false}

test
HTTP 200 2.052715s 421 bytes
{"fields":["address","address_verified","bio","display_name","last_verified_at","links","location","profile_image_url","username","zns_active"],"username":"test-2020","addressPrefix":"u1","address_verified":false,"zns_active":false,"bioType":"null","linksType":"array","hasTestnetAddress":false}

s3missing7f29c0ba
HTTP 404 2.055537s 21 bytes
{"error":"not_found"}

almatymeetup
HTTP 404 4.473535s 21 bytes
{"error":"not_found"}
```

`julian` and `test` returned suffixed profile usernames, mainnet `u1` addresses and `zns_active: false`. No response field contained a `utest1` address in these probes. The testnet name that resolved in step 1 returned HTTP 404 here.

## What leaks

The ZNS indexer sees the connecting IP, timing and headers for a testnet registry download, and can observe its refresh cadence. The two tested SDK requests omit the queried name and local matching adds no network request. Raw `resolve` also gives the indexer the exact name in `params.query`. Raw `status` gives it a status request with empty params. Zcash.me sees the connecting IP, timing, headers and exact username in the GET path, including on a miss.

## 5. ZIP-321 handoff to Nurs

```sh
node resolve.mjs almatymeetup --payment-uri
```

```text
HTTP trace elapsedMs: 459.91
SDK elapsedMs: 492.71
zcash:utest1ht8rwfa5jrac5j3yth40n64wlfhm45xnyxhnfgtxv2a6cz2yd3k0cpsupj83qael3zhm7avqtjcrrxkcm378p6xfd5jqav2hzs9d67sc?amount=0.0001&memo=UzMgWk5TIHNwaWtl
```

Verified that the URI contains the resolved address, `0.0001` TAZ and the 12-byte memo `S3 ZNS spike` in unpadded base64url. [ZIP-321 specification](https://zips.z.cash/zip-0321)

Nurs will pay from Zingo testnet after S2 and record the payment timing and txid. The txid in step 1 is the name's registration transaction.

## Branch check

From the worktree root, `.orchestra/check.sh` exited 0 with no output.

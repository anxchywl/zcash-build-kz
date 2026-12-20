# Protocol

The wire format of a Zatoll call, and how it differs from x402. Back to the [README](../README.md#how-it-works).

1. **Prices, before any payment.** `GET /.well-known/zatoll.json` lists the paid routes of the running server. At the top it has `x402Version`, `scheme`, `network` and `feeHintZat`, the network fee that the payer adds. Each entry of `paid` has `method` (always `POST`), `path`, `description`, `priceZat`, `minConfirmations` and `body`, a JSON Schema of the request. Prices are whole zatoshi. The list is built from the route handlers, so it shows the price that the route asks.
2. **The first request** is a `POST` with a JSON body and no payment header. The answer is `402`, with the body below and the header `WWW-Authenticate: Zcash-ZIP321 uri="<payment link>", call="<callId>"`, so a client that reads only headers still gets the link.
3. **The request after the payment** has the same body and one more header, `X-PAYMENT`. It is base64url of this JSON: `{"x402Version":1,"scheme":"zcash-shielded","network":"zcash-testnet","payload":{"callId":"..."}}`.
4. **The answer** is `200` with `output`, `model`, `call` and `receiptUrl`, and the header `Zatoll-Receipt` with the same path, `/calls/<callId>`, on the API's own origin. Every repeat that still gets the answer carries it too.

<details>
<summary>The 402 body, field by field</summary>

| Field | Meaning |
|---|---|
| `x402Version`, `error` | `1`, and the price in words |
| `accepts[0].scheme`, `.network` | `zcash-shielded`, and `zcash-testnet` or `zcash-mainnet` |
| `accepts[0].maxAmountRequired`, `.asset` | the price in zatoshi, as a string, and `ZEC` |
| `accepts[0].resource`, `.description`, `.mimeType` | the paid path, what it sells, `application/json` |
| `accepts[0].payTo`, `.maxTimeoutSeconds` | the shielded address of this one call, and how long the call is open |
| `accepts[0].extra.callId`, `.network`, `.source`, `.memo`, `.uri` | the call id, `test` or `main`, `zecd` for a live server or `fixture` for a demo that simulates payments (a server may leave it out; our agent with a real wallet refuses to pay a `fixture` one), the memo `z402:<callId>`, and a ZIP-321 link with address, amount and memo |
| `accepts[0].extra.feeHintZat`, `.minConfirmations`, `.expiresAt` | the network fee to add, the confirmations needed before the answer, and the end of the call in unix seconds |
| `accepts[0].extra.status`, `.missingZat`, `.statusUrl` | what the server has seen so far, what is missing after an underpayment, and a path to poll without paying |

</details>

What a paid route answers:

| Status | When |
|---|---|
| 402 | not paid yet, or underpaid. The body says how much is missing, and the new link asks only for that |
| 200 | paid: the output and a receipt link |
| 400, 413 | the body or the `X-PAYMENT` header is malformed; the text is over 8000 characters or the body over 64 KB |
| 404, 409 | unknown call id; the body is not the one the call was issued for |
| 410 | expired with no payment, or the result was already deleted |
| 429 | more than 10 new calls a minute from one address |
| 502, 503 | the model failed, or the chain cannot be read. A payment is kept, so retry with the same call id |

## How Zatoll differs from x402

The 402 body and the `X-PAYMENT` header follow the x402 version 1 layout, so the fields will look familiar. Zatoll does not work with standard x402 clients or facilitators:
- There is no facilitator. The server checks the payment itself, with its own viewing key.
- `X-PAYMENT` carries only the call id, with no signature and no txid.
- The call id works like a bearer ticket. Someone who has both the id and the exact request body could collect the result.

Other ways to charge per call, from each project's own documentation, read on December 19, 2026. We have not run them.

| | Payer visible on chain | Amount visible on chain | Account needed | Who checks the payment |
|---|---|---|---|---|
| Zatoll (this project) | no | no | none | the API server, with its viewing key |
| [x402 `exact` on EVM chains](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_evm.md) | yes | yes | none for the payer | a facilitator or the API server |
| [CipherPay x402](https://github.com/atmospherelabs-dev/cipherpay-x402) | no, shielded ZEC | no | the seller has a CipherPay API key | CipherPay, with the seller's viewing key |
| [Kage](https://github.com/nickthelegend/zec-shielded-x402) | no, shielded ZEC | no | none for the payer | a facilitator, with the seller's incoming viewing key |
| [oynozan/z402](https://github.com/oynozan/z402), a separate project that uses our working name | no, shielded deposits | deposits hidden; calls are not on chain | the seller registers with the facilitator | a facilitator, by signed vouchers |

"Payer visible on chain: no" holds when the payer sends from a shielded balance. A payment from a transparent address shows that address on chain.

In the three Zcash projects above, a facilitator or a payment service holds the seller's viewing key or checks the vouchers. With Zatoll the seller's own server does that. It still trusts a light server for chain data, which never gets the key. The cost of that choice is an on-chain payment for every call, which voucher designs such as oynozan/z402 avoid.

**Cost and speed.** The payer adds a 10000 zat network fee ([ZIP-317](https://zips.z.cash/zip-0317)); on a 100000 zat call that is 10 percent, and at higher prices the share falls. Each payment uses up a note, and its change can be spent after 3 or 4 blocks, about 2 minutes on testnet. A wallet split into 12 notes can therefore send about 12 payments every 2 minutes. This is arithmetic, not a load test.

## The ironwood pool

zecd reports some shielded notes in a pool named `ironwood`, next to `orchard`; our testnet payments to Orchard-only addresses arrive under that name. zecd 0.11.0-rc1 describes Ironwood (NU6.3) as Orchard "V3" notes that are received at ordinary Orchard addresses, with no receiver of their own ([src/pools.rs](https://github.com/zecrocks/zecd/blob/v0.11.0-rc1/src/pools.rs#L13-L23)). So the code counts `ironwood` as a shielded pool alongside Orchard when it matches payments ([zecd-client.ts](../web/src/lib/zcash/zecd-client.ts)), picks notes to spend ([spend.ts](../web/src/features/agent/spend.ts)) and counts shielded actions in the audit ([explorer.ts](../web/src/features/audit/explorer.ts)).


# Zatoll

**Zatoll lets AI agents pay for API calls with private money.** An agent asks a paid API for something, the API answers "this costs 0.001 ZEC, pay here", the agent pays in shielded ZEC and gets its answer. No account, no API key, no card, no payment company in between. When the agent pays from a shielded balance, nobody watching the blockchain can see who paid, whom or how much.

| [![The landing page with the route code](docs/img/landing.png)](docs/img/landing.png) | [![A payment request with the price and a QR code](docs/img/pay.png)](docs/img/pay.png) | [![A public receipt of a paid call](docs/img/receipt.png)](docs/img/receipt.png) |
|---|---|---|
| The landing page | A request for 0.001 TAZ, waiting for payment | [A real paid call](https://z402.anxchywl.dev/calls/fznxrgnvs5dh): seen after 3 s, served after 8 s |

The pictures show the live site on December 20, 2026, on testnet.

**Why it matters.** Paid APIs are built for people: sign up, add a card, copy a key. An AI agent cannot do that. Payment schemes made for agents, such as x402, fix the sign-up but put every payment on a public chain, so anyone can see which services a company's agents buy and for how much. Zatoll keeps the same simple flow and hides the payment.

**How it works, in three steps.**
1. The agent calls the API. The server answers `402 Payment Required` with a price, a fresh shielded address made for this one call and a payment link.
2. The agent pays from its own shielded Zcash wallet. A person can pay the same request by scanning a QR code.
3. The server sees the payment with its own watch-only wallet, 2 to 20 seconds after the 402 in our testnet runs, and returns the answer. No third party checks the payment. The wallet reads the chain through a public light server, which never gets the viewing key but is trusted to report the chain correctly.

**It pays for itself.** The answers come from an AI model bought through Overpay, and Overpay credits can be bought with ZEC. On December 19, 2026 one real mainnet call earned 0.003 ZEC and `npm run topup` sent 0.0029 ZEC of it, all but the network fee, on to Overpay: the call paid for its own AI. See [The real sale](#the-real-sale).

**Try it.** Live demo on Zcash testnet: [z402.anxchywl.dev](https://z402.anxchywl.dev). Run it on your own machine in two minutes with no wallet or coins: [Installation](#4-installation). An agent that speaks MCP, such as Claude, can use it through our [MCP server](#use-it-from-an-ai-agent-mcp); so far only our own test client has paid through it, not a language model.

**Check it.** One command asks the live site and a public explorer, with no key, wallet or coins:

```bash
cd web && npm ci && npm run verify:judge
```

It prints numbered lines, each `PASS` or `FAIL`: the site is live, an unpaid request gets a valid 402, our eight recorded transactions are mined and fully shielded, and the six testnet receipts say paid and served. It ends with `16 of 16 checks passed`, and exits with 1 if any check fails.

Working name z402; the memo prefix `z402:` keeps it. Not related to [oynozan/z402](https://github.com/oynozan/z402).

| Category | Challenge | Network | License |
|---|---|---|---|
| VI Developer Tools and Infrastructure | Overpay "Open for Business" | testnet; one real sale on mainnet | [MIT](LICENSE) |

## 1. Team

| Who | Lane |
|---|---|
| Maxim Egof ([@anxchywl](https://github.com/anxchywl)) | API, Overpay, server, coordination and merging |
| Askar Shilderkhan ([@Askaaarrr](https://github.com/Askaaarrr)) | Zcash: wallets, payment matching, agent, top-up, audit |
| Nursultan Ramazanov ([@qwavy](https://github.com/qwavy)) | Interface: pages, design, video |

## 2. Project Description

### What it does and for whom

**The problem.** A paid API needs a person to sign up, add a card and copy a key. HTTP 402 schemes such as x402 remove that step, but on a public chain each payment shows the payer, the seller and the amount. Anyone can read which services a company's agents buy.

**For whom.** Developers who want agents to pay per call for their API, and people who build those agents.

**How a call works.**
1. The agent sends `POST /api/summarize`. The server creates a call with its own new shielded address and answers `402` with the price, the address and a payment link.
2. The agent pays from its own wallet. A person can scan the same link as a QR on `/try`.
3. The server sees the payment in the mempool through a watch-only wallet. On mainnet it then waits for one block.
4. The agent sends the same request again with the call id in the `X-PAYMENT` header. The server runs the work once and answers `200`. Another retry returns the stored result and does not run the model again.

The summary or translation comes from a model bought through Overpay. Overpay credits can be bought with ZEC, so the ZEC a call earns on mainnet can pay for the next ones. `npm run topup` does that step.

### Put a price on your own route

This is the whole file behind the first paid route, [web/src/app/api/summarize/route.ts](web/src/app/api/summarize/route.ts):

```ts
import { SummarizeRequestSchema, withPaywall, type PaywallHandler, type SummarizeRequest } from "@/features/paywall";
import { getOverpayClient, summaryPrompt } from "@/features/overpay";
import { env } from "@/lib/env";

/** One summary from Overpay. The paywall answers 502 on a throw or empty output and keeps the payment for a retry. */
const summarize: PaywallHandler<SummarizeRequest> = async (_req, { body }) => {
  const result = await getOverpayClient().infer({ model: env().OVERPAY_MODEL, prompt: summaryPrompt(body.text) });
  return { output: result.output, model: result.model, costCents: result.costCents, overpayOrderId: result.orderId };
};

export const POST = withPaywall(summarize, {
  route: "summarize",
  priceZat: env().PRICE_ZAT,
  schema: SummarizeRequestSchema,
  description: "One summary",
});
```

The paywall is the `withPaywall` call at the end. Your handler gets the validated body and returns `{ output, model, costCents }`. Two options are not shown: `minConfirmations` (default 0 on testnet, 1 on mainnet) and `ttlSeconds` (default 600). To show the route in the price list, add it to [zatoll.json/route.ts](web/src/app/.well-known/zatoll.json/route.ts). It works inside this Next.js app; it is not an npm package.

The second paid route, [web/src/app/api/translate/route.ts](web/src/app/api/translate/route.ts), is the same few lines with another prompt and one more field in the schema. An agent pays for it the same way:

```bash
npm run agent -- --url http://localhost:3000/api/translate --text "Payments can be private."
```

The command sends only the text, so the answer is in English. In fixture mode it prints the same fixed text as a summary does. Send `"to": "kk"` or `"to": "ru"` in the body for the other two.

What the route answers:

| Status | When |
|---|---|
| 402 | not paid yet, or underpaid. The body says how much is missing, and the new link asks only for that |
| 200 | paid: the output and a receipt link |
| 400, 413 | the body or the `X-PAYMENT` header is malformed; the text is over 8000 characters or the body over 64 KB |
| 404, 409 | unknown call id; the body is not the one the call was issued for |
| 410 | expired with no payment, or the result was already deleted |
| 429 | more than 10 new calls a minute from one address |
| 502, 503 | the model failed, or the chain cannot be read. A payment is kept, so retry with the same call id |

### Protocol

1. **Prices, before any payment.** `GET /.well-known/zatoll.json` lists the paid routes of the running server. At the top it has `x402Version`, `scheme`, `network` and `feeHintZat`, the network fee that the payer adds. Each entry of `paid` has `method` (always `POST`), `path`, `description`, `priceZat`, `minConfirmations` and `body`, a JSON Schema of the request. Prices are whole zatoshi. The list is built from the route handlers, so it shows the price that the route asks.
2. **The first request** is a `POST` with a JSON body and no payment header. The answer is `402` with this body:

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

The same 402 also carries the header `WWW-Authenticate: Zcash-ZIP321 uri="<payment link>", call="<callId>"`, so a client that reads only headers still gets the link.

3. **The request after the payment** has the same body and one more header, `X-PAYMENT`. It is base64url of this JSON: `{"x402Version":1,"scheme":"zcash-shielded","network":"zcash-testnet","payload":{"callId":"..."}}`.
4. **The answer** is `200` with `output`, `model`, `call` and `receiptUrl`, and the header `Zatoll-Receipt` with the same path, `/calls/<callId>`, on the API's own origin. Every repeat that still gets the answer carries it too.

### How Zatoll differs from x402

The 402 body and the `X-PAYMENT` header follow the x402 version 1 layout, so the fields will look familiar. Zatoll does not work with standard x402 clients or facilitators:
- There is no facilitator. The server checks the payment itself, with its own viewing key.
- `X-PAYMENT` carries only the call id, with no signature and no txid.
- The call id works like a bearer ticket. Someone who has both the id and the exact request body could collect the result.

#### Other ways to charge per call

From each project's own documentation, read on December 19, 2026. We have not run them.

| | Payer visible on chain | Amount visible on chain | Account needed | Who checks the payment |
|---|---|---|---|---|
| Zatoll (this project) | no | no | none | the API server, with its viewing key |
| [x402 `exact` on EVM chains](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_evm.md) | yes | yes | none for the payer | a facilitator or the API server |
| [CipherPay x402](https://github.com/atmospherelabs-dev/cipherpay-x402) | no, shielded ZEC | no | the seller has a CipherPay API key | CipherPay, with the seller's viewing key |
| [Kage](https://github.com/nickthelegend/zec-shielded-x402) | no, shielded ZEC | no | none for the payer | a facilitator, with the seller's incoming viewing key |
| [oynozan/z402](https://github.com/oynozan/z402), a separate project that uses our working name | no, shielded deposits | deposits hidden; calls are not on chain | the seller registers with the facilitator | a facilitator, by signed vouchers |

Other projects also charge for HTTP calls in shielded ZEC. What differs here is who has to be trusted: in the three Zcash projects above, a facilitator or a payment service holds the seller's viewing key or checks the vouchers. With Zatoll the seller's own server does that. It still trusts a light server for chain data, which never gets the key. The cost of that choice is an on-chain payment for every call, which voucher designs such as oynozan/z402 avoid.

#### Cost and speed

- The payer adds a 10000 zat network fee ([ZIP-317](https://zips.z.cash/zip-0317)). On a 100000 zat call that is 10 percent. At higher prices the share falls.
- Each payment uses up a note, and its change can be spent after 3 or 4 blocks, about 2 minutes on testnet. A wallet split into 12 notes can therefore send about 12 payments every 2 minutes. This is arithmetic, not a load test.

## 3. Zcash Integration

### How Zatoll uses Zcash

| What | How | Where in the code |
|---|---|---|
| Payment request | a ZIP-321 link with address, amount and memo, in the 402 body and as a QR | [zip321.ts](web/src/lib/zcash/zip321.ts), [challenge.ts](web/src/features/paywall/challenge.ts) |
| One address per call | a new diversified unified address with an Orchard receiver only. It has no transparent receiver, so a payment to it always arrives shielded | [zecd-client.ts](web/src/lib/zcash/zecd-client.ts) |
| Detection | a watch-only wallet imported from a viewing key (UFVK). Payments are matched by address, so an edited memo does not lose one | [match.ts](web/src/features/payments/match.ts), [refresh.ts](web/src/features/payments/refresh.ts) |
| Memo | `z402:<callId>`, encrypted to the receiver. The server does not need it to match a payment: it lets the payer find the call in their own wallet history, and `npm run audit:payments -- --decrypt` checks it against the call | [memo.ts](web/src/lib/zcash/memo.ts) |
| Agent payment | `z_sendmany` with the `FullPrivacy` policy, from shielded notes only | [spend.ts](web/src/features/agent/spend.ts) |
| Overpay top-up | a shielded mainnet payment of what named calls earned | [topup/](web/src/features/topup/) |

All chain access goes through [zecd](https://github.com/zecrocks/zecd) 0.11.0-rc1 in light mode. The web server has no wallet that can spend. The server and the agent use separate daemons with separate passwords.

zecd reports some shielded notes in a pool named `ironwood`, next to `orchard`; our testnet payments to Orchard-only addresses arrive under that name, and we found no zecd documentation that defines it further, so the code simply counts `ironwood` as a shielded pool alongside Orchard when it matches payments ([zecd-client.ts](web/src/lib/zcash/zecd-client.ts)), picks notes to spend ([spend.ts](web/src/features/agent/spend.ts)) and counts shielded actions in the audit ([explorer.ts](web/src/features/audit/explorer.ts)).

#### What stays private and what still leaks

| Data | Who can see it | What still leaks |
|---|---|---|
| Payer, seller and amount | hidden on the public chain | the 402 states the price, so the amount is easy to guess. The fee, the number of actions and the block time are public |
| Amount and memo of each payment | the API operator, through the viewing key | a stolen viewing key shows every incoming payment, and the outgoing ones if that wallet spends. It cannot spend |
| Who called the API | the API server sees the IP address and the time | the server can tie an IP address to a payment by timing |
| The public receipt | anyone with its link | the amount and the times, but not the address, memo, txid or block height. The times still narrow the payment down to a few transactions |
| The text you send | the API server, Overpay and the model provider | it is not end-to-end private. Before it leaves our server, obvious secrets in it (private keys, API tokens, card numbers, IBANs, email addresses, seed phrases) are replaced with a tag such as `[card]`, and the answer says how many. We store only a keyed hash (HMAC) of the original text and delete the output 24 hours after serving |
| The wallets' network traffic | the light server (`testnet.zec.rocks`) | it sees the daemon's IP address and when it syncs or sends |

**Who must be trusted, and for what.**

| Party | Trusted to | Not trusted with |
|---|---|---|
| The Zcash protocol | keep payer, seller and amount off the public chain | nothing else: what the 402 and the server see is listed above |
| The API operator | serve the call it was paid for, keep the viewing key safe | spending: the web server holds no key that can spend |
| Overpay and the model provider | run the model on the text and return the answer | the payment: they never see the Zcash transaction |
| The light server | relay blocks and transactions | spending or reading memos; it sees the daemon's IP address and timing |
| The payer's agent | stay inside its origin list and spend caps | the seller's word: it checks the 402 against its own limits before it pays |

**What the store keeps, and for how long.** The text you send is never stored, only its keyed hash. The model output is deleted 24 hours after the call is served (`PURGE_AFTER_HOURS`). The call record (address, memo, txids, amount and times) is kept with no end date, because the receipt and the audit read it.

This holds when you pay from a shielded balance in the same pool. A payment straight from a transparent address shows its sender and amount on chain. One that moves coins between two shielded pools can show the amount. The server cannot tell the difference, but `npm run audit:payments` can, for the payments in `docs/evidence.json`.

**0-conf trust.** On testnet a call is served by default when its payment is in the mempool, before any block. On mainnet the default is one confirmation, about 75 seconds on average. Our mainnet sale ran before that change. A payment with no confirmation could still be double spent or never be mined, and then the seller has worked for free. The payer takes no such risk. The code does not raise the number of confirmations with the price, so set `minConfirmations` on routes where one lost payment matters.

The long version is in [docs/threat-model.md](docs/threat-model.md).

### The two wallets and the Overpay top-up

Testnet and mainnet never mix. Testnet coins (TAZ) have no value, so testnet earnings on the dashboard are nominal. Overpay takes only mainnet ZEC.

`web/infra/zecd/setup.sh main` creates a mainnet `treasury` wallet that can spend, and a watch-only copy that the server reads when `ZCASH_NETWORK=main`. The top-up runs from the command line, never from the web server:

```bash
npm run topup -- --from-calls <callId>
```

This shows a plan and pays nothing. Only the same line with `--send` at the end moves money, and a person runs it. It sends what the named mainnet calls earned, minus the network fee, once their payments have 10 confirmations. It does nothing while the Overpay balance is at or above `TOPUP_THRESHOLD_CENTS`.

### The real sale

On December 19, 2026 the project made one real sale on mainnet, and the money from it bought credits for the next summaries.

1. **The call.** A teammate paid 0.003 ZEC for one summary on `/try`, from the shielded balance of their own Zillions web wallet (v1.25.0). Call `5b361raewyml`, txid [`b26ceefb62ea...`](https://api.zecblock.com/v1/transactions/b26ceefb62eac111aa99e818cc136c32caea7102a6dc1e6079ec1bdf11856ffa), block 3694120.
2. **The top-up.** After more than 10 confirmations a person ran `npm run topup` with `--send`. It sent 0.0029 ZEC, what the call earned minus the network fee, worth 1.94 USD at that moment, to our Overpay credit address. Txid [`d9c8ea022629...`](https://api.zecblock.com/v1/transactions/d9c8ea022629134e5aa1a54877b003d05b6323cab3eba79a00daf9e1479b184f), block 3694142. The Overpay balance went from 49.99 to 51.94 USD.

`npm run audit:payments` checks both on a public explorer: mined, and fully shielded. What to know about this run:
- The payer is on our team, so this shows that the loop works, not that there is demand.
- The first try to make the summary failed, because the model provider behind Overpay was not available. Nothing was charged, the payment was kept, and a retry with the same call id got the summary.
- By our records the server saw the payment 639 seconds after it sent the 402, and a call is open for 600. Zatoll serves a late payment, so it was not lost.
- The price was 0.003 ZEC instead of 0.001, because Overpay takes no top-up under 1 USD.
- We raised `TOPUP_THRESHOLD_CENTS` for it. The balance was not low, and with the default the command would have done nothing.
- The sale ran on its own copy of the app with its own call store. The public site stays on testnet, so its dashboard does not show this call.

## 4. Installation

### Fixture mode, for judges

You need Node 22 or later. Fixture mode is the supported install for a judge: no wallet, daemon, key or coins. Chain data comes from files, payments are simulated, and the app and the agent label them as such. The file holds two sample addresses, so fixture calls reuse them; a real server makes a new one for every call.

```bash
git clone https://github.com/anxchywl/zcash-build-kz.git
cd zcash-build-kz/web
npm ci
npm run dev
```

### Pay the live site from your own wallet

This needs no server of your own, only a testnet wallet with shielded coins. Get some from the [testnet faucet](https://faucet.testnet.valargroup.dev); a call costs 0.001 TAZ plus the network fee. Open [z402.anxchywl.dev/try](https://z402.anxchywl.dev/try), press "Get a summary", then scan the QR code or paste the payment link into the wallet. The page shows the payment when the server sees it, returns the summary and links to the receipt. On testnet we have paid only from our own agent's wallet. On mainnet a teammate paid the same page from the Zillions web wallet, see [The real sale](#the-real-sale). We have not tried other wallets.

### Testnet setup

This path needs Docker, test coins and, for real summaries, an Overpay key.

1. Start the two testnet daemons, from the repository root. The script prints the variables to set and the agent's address.
   ```bash
   web/infra/zecd/setup.sh
   ```
2. In `web/`, copy `.env.example` to `.env` and fill it in. Never commit `.env`.

   | Variable | Value |
   |---|---|
   | `CHAIN_SOURCE` | `zecd` |
   | `ZECD_RPC_URL`, `ZECD_HEALTH_URL`, `ZECD_WALLET`, `ZECD_RPC_USER`, `ZECD_RPC_PASSWORD` | the watch-only daemon, as printed by the script |
   | `ZECD_AGENT_RPC_URL`, `ZECD_AGENT_WALLET`, `ZECD_AGENT_RPC_USER`, `ZECD_AGENT_RPC_PASSWORD` | the agent's daemon, used only by `npm run agent` |
   | `OPERATOR_TOKEN` | at least 24 characters, protects the dashboard. `openssl rand -hex 24` makes one |
   | `REQUEST_HASH_KEY` | at least 32 characters, keys the stored hash of each request. `openssl rand -hex 32` makes one. Without it every restart makes a new key, and a paid retry after the restart gets a 409 |
   | `OVERPAY_SOURCE`, `OVERPAY_API_KEY` | `live` and your key. Without them the summary is a fixture text, even when the payment is real |

3. Send test coins to the agent's address from the [testnet faucet](https://faucet.testnet.valargroup.dev). Wait for 10 confirmations, about 4 minutes.
4. From `web/`, split the wallet once so calls can run back to back. This sends a real testnet transaction.
   ```bash
   npm run agent -- --split 12
   ```
5. About 2 minutes later, start the app with `npm run dev`. In a second terminal, pay for a call:
   ```bash
   npm run agent -- --text "$(cat demo/input.txt)"
   ```

The agent refuses a call that costs more than 200000 zat with the fee. Change that with `--max-zat`. `--dry-run` shows the price and stops before paying. To pay a Zatoll API on another host, add `--url`.

## 5. Running the Project

Start the app as in [Installation](#4-installation): `npm run dev` in `web/`. When it prints `Ready`, open a second terminal in `web/`:

```bash
curl -i http://localhost:3000/api/health
npm run agent -- --text "$(cat demo/input.txt)"
```

The first command answers `200` with `"source":"fixture"`. The second runs the whole loop: it gets a 402, skips the payment, retries and prints the answer. Each line the agent prints starts with `simulated, no payment was made:`. Node may first say that a variables file was not found. That is fine in this mode.

If port 3000 is taken, start with `PORT=3017 npm run dev`, use 3017 in the links below and add `--url http://localhost:3017/api/summarize` to the agent command.

Then open:
- [/](http://localhost:3000/): what Zatoll is, on one page.
- [/try](http://localhost:3000/try): pay as a person, by QR. In fixture mode the payment appears by itself after about 4 seconds. Do not pay this QR.
- [/dashboard](http://localhost:3000/dashboard): the operator view, with five made-up calls next to your own. In fixture mode it and `/api/calls` are open without a token; with `CHAIN_SOURCE=zecd` they need `OPERATOR_TOKEN`.
- [/calls/fx0000000001](http://localhost:3000/calls/fx0000000001): a public receipt. A real served one on the live site: [/calls/fznxrgnvs5dh](https://z402.anxchywl.dev/calls/fznxrgnvs5dh).

### Use it from an AI agent (MCP)

`npm run -s mcp` is an MCP server over stdio with two tools. `list_paid_endpoints` reads the price list of each API you allow and never pays. `pay_and_fetch` calls a Zatoll-paid route and pays from the agent's own testnet wallet. An agent that speaks MCP, such as Claude Code or Claude Desktop, can use both. Add this to the client's MCP configuration, with your own path and origin:

```json
{
  "mcpServers": {
    "zatoll": {
      "command": "npm",
      "args": [
        "--prefix", "/path/to/zcash-build-kz/web", "run", "-s", "mcp", "--",
        "--allow-origin", "http://localhost:3000",
        "--max-zat", "200000",
        "--session-zat", "1000000"
      ]
    }
  }
}
```

Keep the `-s`. Without it npm prints to the same stream as the protocol. Passwords do not belong in this file: the server reads `web/.env`, as `npm run agent` does. In fixture mode it calls no wallet and labels every `pay_and_fetch` result as simulated, so you can try it without coins.

**A language model decides when to pay.** A web page or an API answer can talk it into a payment you did not want. These limits are the protection, and only the person who starts the server sets them:

| Flag | What it limits | Default |
|---|---|---|
| `--allow-origin` | the only origins the tool may call. Repeat it for more. https, or http on localhost. Redirects are not followed | none, so it is required with `CHAIN_SOURCE=zecd` |
| `--max-zat` | one call, network fee included. The model can lower it and never raise it | 200000 |
| `--session-zat` | all calls of one server process, until it stops. A payment with an unknown outcome counts as spent | 1000000 |

- **The budget belongs to one server process.** It starts again after a restart, and each client or window that starts its own server gets its own budget. Keep only as much in the agent's wallet as you can lose, and let your client ask you before each call.
- **The fee is an estimate.** The limits count 10000 zat, or more if the API says so. A wallet with many small notes can pay a higher fee.
- **An answer can be late.** The tool then says not to pay again and gives a `call_id`. The same request with that `call_id` fetches the answer and never pays. The server also remembers it, so the same request without a `call_id` is not paid twice until its answer was returned, or a restart. After that, the same request is a new call and is paid again.
- **The answer is untrusted text.** It comes back as data, cut at 20000 characters, but the model still reads it.

#### What the agent will not pay

Each refusal below comes back to the model as a tool error with a plain reason that ends with "Nothing was paid.", and the wallet is not called. The tests are in [mcp-safety.test.ts](web/tests/unit/mcp-safety.test.ts).

| What a page or an API tries | What the tool does |
|---|---|
| An answer sends the model to a paid url on another origin | refuses the url and sends it no request, if the operator did not allow that origin |
| An allowed API redirects to another origin | does not follow it |
| A price above `--max-zat`, even if the model raises `max_zat` | refuses; only the operator can raise the limit |
| A 402 that names one address or amount, and another in its payment link | refuses |
| A second request for money for a call that was already paid, to another address | refuses; one call is paid once |

It cannot tell that an allowed API has changed its own address. Zatoll makes a new address for every call, so that payments cannot be linked, and a new address is normal. An API you allow can therefore be paid up to your limits, so allow only those you trust.

Each payment is written to the server's error output, with the call id and the txid, so you can check what the model did.

## 6. Testing

### Automated tests

From `web/`:

```bash
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

The ZIP-321 and address code is also tested against 83 official Zcash test vectors, listed with their source in [web/fixtures/vectors/](web/fixtures/vectors/README.md). [SECURITY.md](SECURITY.md) maps each attack we know of to the test that stops it, and lists the ones no test covers.

`npm test` ends with all tests passed. `npm run typecheck` prints no errors. `npm run build` ends with the route table. `npm run test:e2e` runs the screens at desktop width and 375 px, in fixture mode, on port 3100.

### Check the real payments

`docs/evidence.json` lists payments our team made itself: six paid testnet calls, three of them through our MCP server by a test client, not a language model, and [one sale on mainnet](#the-real-sale) with the top-up it funded. A real model answered every call, through Overpay. [docs/evidence.md](docs/evidence.md) is the same list for reading. To check it, with network access but no key or daemon, from `web/`:

```bash
npm run audit:payments
```

There are two levels, and they prove different things:

| | Level 1, the default | Level 2, `--decrypt` |
|---|---|---|
| Who can run it | anyone, with no key and no daemon | only us, because it needs our viewing key |
| What it asks | a public explorer, zecblock.com | our own watch-only wallet |
| What it shows | the txid is mined at the stated height, and whether the transaction is fully shielded: one shielded pool, no transparent input or output | the testnet payment has the stated amount and memo |
| What it does not show | the amount, or that the transaction belongs to Zatoll | anything about mainnet payments and top-ups, which it skips |

We do not publish a viewing key, in this repository or outside it. It would reveal every payment to that wallet, not only the ones in the list.

The same split works for an accountant or an auditor: give them the viewing key of the receiving wallet and they can run Level 2 themselves and see every paid call, amount and memo, with no way to spend. The key never needs to reach the web server's users or Overpay.

The command ends with `result: every check that ran passed`. It exits with 1 when an entry fails or the explorer cannot be reached.

## 7. Project Limitations

- **No refunds.** A late payment is still served. An underpaid call waits for the rest. If the service never recovers, the seller has to return the money by hand.
- **One process, one file.** Calls live in `web/.data/z402.json` with no database, and the locks and rate limits live in memory. Do not run two copies on one store.
- **Records are kept.** The store holds each call's address, memo, txids and amount with no end date. Only the model output is deleted.
- **The rate limit needs one proxy in front.** It reads the address that the proxy adds last to `x-forwarded-for`, so the app port must not be public. A caller with many IPv6 addresses can still get around it.
- **Every 402 leaves a trace.** An unpaid call also uses up a new address and a row in the store, and both stay. Each status check reads the wallet's whole payment list. This is fine for a demo, not for heavy traffic.
- **It depends on Overpay and the model seller.** On December 20, 2026 Overpay rejected every order for the OpenAI model we used, and paid calls answered 502 until we set `OVERPAY_MODEL` to a DeepSeek model. The payments were kept and the calls were served on a retry. There is no automatic switch to another model.
- **Text answers only.** A paid route returns one text output with a model name and a cost.
- **Early software.** zecd is a release candidate. Zatoll has had no outside security audit.
- **Simulated parts.** In fixture mode the payments, the summaries, the five dashboard calls and the Overpay balance are not real.

## Existing work and AI assistance

**Before the build window.** The build window opened on December 19, 2026 at 11:00 (UTC+5). Earlier that day the repository already held a team workflow kit (rules, checks, CI, secret scan), research on zecd and Zcash names, and an app scaffold with the chain client, ZIP-321 and memo helpers, fixtures and tests. The paywall, agent, dashboard, receipts, top-up and audit were built after that.

**AI assistance.** This project was built with AI coding agents, and they wrote most of the code and documents, this README included. All three of us used Claude Code, OpenAI Codex and Antigravity. The main one was Claude Code with Claude Opus 5.5. Claude subagents also did research, code review and scoring of the plan. People chose the idea and the scope, and they handle the wallets and real payments. Changes were checked with type checks, unit and browser tests, a secret scan and a review before merging.

How the agents and people split the work, with briefs, a board and review, is in [docs/how-we-built-it.md](docs/how-we-built-it.md).

### Libraries and tools

| Used for | What | License |
|---|---|---|
| App | Next.js, React, zod, qrcode | MIT |
| Icons | lucide-react | ISC |
| Development | TypeScript, Playwright | Apache-2.0 |
| Development | tsx, Vitest, ESLint | MIT |
| Zcash wallet daemon | zecd 0.11.0-rc1, run from its Docker image | MIT or Apache-2.0 |

The drifting shapes on the landing page are adapted from our teammate's earlier site, [anxchywl/GoogleDevelopersGroup](https://github.com/anxchywl/GoogleDevelopersGroup) (MIT). The toll keeper is a new drawing made with Claude. Its action scheduler, the way its eyes follow the mouse and some of its CSS animations are adapted from the mascot in the same teammate's [anxchywl/Shumy](https://github.com/anxchywl/Shumy), at their request.

We also use services we did not build: Overpay for the model, a public light server for chain data, zecblock.com for the audit and CoinGecko for the ZEC price in the top-up. The 402 layout comes from x402. The agent skills `frontend-design` and `webapp-testing` in `.claude/skills/` are third-party and carry their license files.

## Submitted version and demo

- Application: [z402.anxchywl.dev](https://z402.anxchywl.dev), on testnet
- **TODO(submission):** the submitted commit and the video link

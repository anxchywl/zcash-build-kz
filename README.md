# Zatoll

**Zatoll lets AI agents pay for API calls with private money.** An agent asks a paid API for something, the API answers "this costs 0.001 ZEC, pay here", the agent pays in shielded ZEC and gets its answer. No account, no API key, no card, no payment company in between. When the agent pays from a shielded balance, nobody watching the blockchain can see who paid, whom or how much.

**It works for any API, not only AI.** `withPaywall` wraps any Next.js route handler: a search, a data feed, a file conversion, a scraper, an image or model endpoint, set at its own price per call. The live site sells three demo routes: `inspect` reads a Zcash address or payment link with no AI behind it, summarize and translate ask a model. See [Use it in your own API](#use-it-in-your-own-api).

| [![The landing page with the count of real payments](docs/img/landing.png)](docs/img/landing.png) | [![A payment request with the price and a QR code](docs/img/pay.png)](docs/img/pay.png) | [![A public receipt of a paid call](docs/img/receipt.png)](docs/img/receipt.png) |
|---|---|---|
| The landing page | A request for 0.001 TAZ, waiting for payment | [A real paid call](https://z402.anxchywl.dev/calls/fznxrgnvs5dh): seen after 3 s, served after 8 s |

The pictures show the live site on December 20, 2026, on testnet.

| Category | Challenge | Network | License |
|---|---|---|---|
| VI Developer Tools and Infrastructure | Overpay "Open for Business" | testnet; one real sale on mainnet | [MIT](LICENSE) |

**Why it matters.** Paid APIs are built for people: sign up, add a card, copy a key. An AI agent cannot do that. Payment schemes made for agents, such as x402, fix the sign-up but put every payment on a public chain, so anyone can see which services a company's agents buy and for how much. Zatoll keeps the same simple flow and hides the payment. It is for developers who want agents to pay per call for their API, and for people who build those agents.

**One sale paid for its own AI.** The answers come from an AI model bought through Overpay, and Overpay credits can be bought with ZEC. On December 19, 2026 one real mainnet call earned 0.003 ZEC and `npm run topup` sent 0.0029 ZEC of it, all but the network fee, on to Overpay: the call paid for its own AI. See [The real sale](#the-real-sale).

Working name z402; the memo prefix `z402:` keeps it. Not related to [oynozan/z402](https://github.com/oynozan/z402).

## Contents

[Try it](#try-it) · [Check it](#check-it) · [How it works](#how-it-works) · [Use it in your own API](#use-it-in-your-own-api) · [Use it from an AI agent](#use-it-from-an-ai-agent-mcp) · [Privacy](#what-stays-private-and-what-still-leaks) · [The real sale](#the-real-sale) · [Testing](#testing) · [Limitations](#limitations) · [Disclosure](#existing-work-and-ai-assistance) · [Team](#team)

In [docs/](docs/): [protocol](docs/protocol.md) · [integrate](docs/integrate.md) · [MCP](docs/mcp.md) · [testing](docs/testing.md) · [testnet setup](docs/testnet.md) · [threat model](docs/threat-model.md) · [evidence](docs/evidence.md)

## Try it

**On the live site.** [z402.anxchywl.dev](https://z402.anxchywl.dev) runs on Zcash testnet. To pay it from your own wallet, get testnet coins from the [testnet faucet](https://faucet.testnet.valargroup.dev); a call costs 0.001 TAZ plus the network fee. Open [/try](https://z402.anxchywl.dev/try), press "Get a summary", then scan the QR code or paste the payment link into the wallet. The page shows the payment when the server sees it, returns the summary and links to the receipt. On testnet we have paid only from our own agent's wallet. On mainnet a teammate paid the same page from the Zillions web wallet, see [The real sale](#the-real-sale). We have not tried other wallets.

**On your own machine, in fixture mode.** This is the supported install for a judge: no wallet, daemon, key or coins. Chain data comes from files, payments are simulated, and the app and the agent label them as such. The file holds two sample addresses, so fixture calls reuse them; a real server makes a new one for every call. You need Node 22 or later.

```bash
git clone https://github.com/anxchywl/zcash-build-kz.git
cd zcash-build-kz/web
npm ci
npm run dev
```

When it prints `Ready`, open a second terminal in `web/`:

```bash
curl -i http://localhost:3000/api/health
npm run agent -- --text "$(cat demo/input.txt)"
```

The first command answers `200` with `"source":"fixture"`. The second runs the whole loop: it gets a 402, skips the payment, retries and prints the answer. Each line the agent prints starts with `simulated, no payment was made:`. Node may first say that a variables file was not found. That is fine in this mode. If port 3000 is taken, start with `PORT=3017 npm run dev`, use 3017 in the links below and add `--url http://localhost:3017/api/summarize` to the agent command.

Then open [/](http://localhost:3000/), [/try](http://localhost:3000/try) (in fixture mode the payment appears by itself after about 4 seconds; do not pay this QR), [/dashboard](http://localhost:3000/dashboard) (five made-up calls next to your own, open without a token in fixture mode) and a public receipt, [/calls/fx0000000001](http://localhost:3000/calls/fx0000000001).

To run it against testnet with real payments, see [docs/testnet.md](docs/testnet.md).

## Check it

One command asks the live site and a public explorer, with no key, wallet or coins:

```bash
cd web && npm ci && npm run verify:judge
```

It prints numbered lines, each `PASS` or `FAIL`: the site is live, an unpaid request gets a valid 402, our nine recorded transactions are mined and fully shielded, and the seven testnet receipts say paid and served. It ends with `18 of 18 checks passed`, and exits with 1 if any check fails. The payments it checks, and how to audit them yourself, are in [Check the real payments](#check-the-real-payments).

## How it works

1. **The agent calls the API.** It sends `POST /api/summarize`. The server creates a call with its own new shielded address and answers `402 Payment Required` with the price, the address and a payment link.
2. **The agent pays** from its own shielded Zcash wallet. A person can pay the same request by scanning the link as a QR on `/try`.
3. **The server sees the payment** in the mempool through its own watch-only wallet, 2 to 20 seconds after the 402 in our testnet runs. On mainnet it then waits for one block. No third party checks the payment.
4. **The agent sends the same request again** with the call id in the `X-PAYMENT` header. The server runs the work once and answers `200`. Another retry returns the stored result and does not run the model again.

The summary or translation comes from a model bought through Overpay.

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

The `ironwood` pool zecd reports, the wire format, the 402 body field by field, the status codes and how Zatoll differs from x402 and other per-call schemes are in [docs/protocol.md](docs/protocol.md).

## Use it in your own API

`withPaywall` wraps a Next.js App Router `POST` handler. This is the whole file behind the `inspect` route, [web/src/app/api/inspect/route.ts](web/src/app/api/inspect/route.ts), which needs no AI:

```ts
import { inspect, InspectRequestSchema } from "@/features/inspect";
import { withPaywall } from "@/features/paywall";
import { env } from "@/lib/env";

/** A paid route with no AI behind it: the answer is computed here, so it needs no other service. */
export const POST = withPaywall(
  async (_req, { body }) => ({
    output: JSON.stringify(inspect(body.text, env().ZCASH_NETWORK), null, 2),
    model: "no AI model",
    costCents: 0,
  }),
  { route: "inspect", priceZat: env().PRICE_ZAT, schema: InspectRequestSchema, description: "What one Zcash address or payment link says" },
);
```

The files to copy, every option, the settings it needs and an AI route are in [docs/integrate.md](docs/integrate.md).

## Use it from an AI agent (MCP)

`npm run -s mcp` is an MCP server over stdio with two tools. `list_paid_endpoints` reads the price list of each API you allow and never pays. `pay_and_fetch` calls a Zatoll-paid route and pays from the agent's own testnet wallet. An agent that speaks MCP, such as Claude Code or Claude Desktop, can use both; so far only our own test client has paid through it, not a language model.

Only the person who starts the server sets its limits: the allowed origins (`--allow-origin`), the price of one call (`--max-zat`) and the budget of one server process (`--session-zat`). The configuration, the limits and what the tool refuses to pay are in [docs/mcp.md](docs/mcp.md).

## What stays private and what still leaks

| Data | Who can see it | What still leaks |
|---|---|---|
| Payer, seller and amount | hidden on the public chain | the 402 states the price, so the amount is easy to guess. The fee, the number of actions and the block time are public |
| Amount and memo of each payment | the API operator, through the viewing key | a stolen viewing key shows every incoming payment, and the outgoing ones if that wallet spends. It cannot spend |
| Who called the API | the API server sees the IP address and the time | the server can tie an IP address to a payment by timing |
| The public receipt | anyone with its link | the amount and the times, but not the address, memo, txid or block height. The times still narrow the payment down to a few transactions |
| The text you send | the API server, Overpay and the model provider; for `inspect`, the API server only | it is not end-to-end private. Before it leaves our server, obvious secrets in it (private keys, API tokens, card numbers, IBANs, email addresses, seed phrases) are replaced with a tag such as `[card]`, and the answer says how many. We store only a keyed hash (HMAC) of the original text and delete the output 24 hours after serving (`PURGE_AFTER_HOURS`) |
| The wallets' network traffic | the light server (`testnet.zec.rocks`) | it sees the daemon's IP address and when it syncs or sends |

This holds when you pay from a shielded balance in the same pool. A payment straight from a transparent address shows its sender and amount on chain. One that moves coins between two shielded pools can show the amount. The server cannot tell the difference, but `npm run audit:payments` can, for the payments in `docs/evidence.json`.

**0-conf trust.** On testnet a call is served by default when its payment is in the mempool, before any block. On mainnet the default is one confirmation, about 75 seconds on average. Our mainnet sale ran before that change. A payment with no confirmation could still be double spent or never be mined, and then the seller has worked for free. The payer takes no such risk. The code does not raise the number of confirmations with the price, so set `minConfirmations` on routes where one lost payment matters.

Who must be trusted for what, what a stolen key reveals and what the store keeps are in [docs/threat-model.md](docs/threat-model.md). Each attack we know of, with the test that stops it and the gaps no test covers, is in [SECURITY.md](SECURITY.md).

## The real sale

How `npm run topup` works, and the mainnet wallets behind it, is in [docs/integrate.md](docs/integrate.md#pay-for-the-model-with-what-calls-earn).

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

## Testing

From `web/`: `npm test`, `npm run typecheck`, `npm run build`, and `npx playwright install chromium` then `npm run test:e2e`. What each prints, and the 83 official Zcash test vectors, are in [docs/testing.md](docs/testing.md).

### Check the real payments

`npm run audit:payments` checks every payment in `docs/evidence.json` on a public explorer, with no key or daemon. What it proves at each level is in [docs/testing.md](docs/testing.md#check-the-real-payments).

## Limitations

- **No refunds.** A late payment is still served. An underpaid call waits for the rest. If the service never recovers, the seller has to return the money by hand.
- **One process, one file.** Calls live in `web/.data/z402.json` with no database, and the locks and rate limits live in memory. Do not run two copies on one store.
- **Records are kept.** The store holds each call's address, memo, txids and amount with no end date, because the receipt and the audit read it. Only the model output is deleted.
- **The rate limit needs one proxy in front.** It reads the address that the proxy adds last to `x-forwarded-for`, so the app port must not be public. A caller with many IPv6 addresses can still get around it.
- **Every 402 leaves a trace.** An unpaid call also uses up a new address and a row in the store, and both stay. Each status check reads the wallet's whole payment list. This is fine for a demo, not for heavy traffic.
- **It depends on Overpay and the model seller.** On December 20, 2026 Overpay rejected every order for the OpenAI model we used, and paid calls answered 502 until we set `OVERPAY_MODEL` to a DeepSeek model. The payments were kept and the calls were served on a retry. Later the same day orders failed again, so a paid summary or translation may answer 502 until Overpay recovers; the payment is kept, and the inspect route, which uses no model, still answers. There is no automatic switch to another model.
- **Text answers only.** A paid route returns one text output with a model name and a cost.
- **Early software.** zecd is a release candidate. Zatoll has had no outside security audit.
- **Simulated parts.** In fixture mode the payments, the summaries, the five dashboard calls and the Overpay balance are not real.

## Existing work and AI assistance

**Before the build window.** The build window opened on December 19, 2026 at 11:00 (UTC+5). Earlier that day the repository already held a team workflow kit (rules, checks, CI, secret scan), research on zecd and Zcash names, and an app scaffold with the chain client, ZIP-321 and memo helpers, fixtures and tests. The paywall, agent, dashboard, receipts, top-up and audit were built after that.

**AI assistance.** This project was built with AI coding agents, and they wrote most of the code and documents, this README included. All three of us used Claude Code, OpenAI Codex and Antigravity. The main one was Claude Code with Claude Opus 5.5. Claude subagents also did research, code review and scoring of the plan. People chose the idea and the scope, and they handle the wallets and real payments. Changes were checked with type checks, unit and browser tests, a secret scan and a review before merging.

How the agents and people split the work, with briefs, a board and review, is in [.orchestra/README.md](.orchestra/README.md). That folder is process material and is not needed to run the app.

| Used for | What | License |
|---|---|---|
| App | Next.js, React, zod, qrcode | MIT |
| Icons | lucide-react | ISC |
| Development | TypeScript, Playwright | Apache-2.0 |
| Development | tsx, Vitest, ESLint | MIT |
| Zcash wallet daemon | zecd 0.11.0-rc1, run from its Docker image | MIT or Apache-2.0 |

The drifting shapes on the landing page are adapted from our teammate's earlier site, [anxchywl/GoogleDevelopersGroup](https://github.com/anxchywl/GoogleDevelopersGroup) (MIT). The toll keeper is a new drawing made with Claude. Its action scheduler, the way its eyes follow the mouse and some of its CSS animations are adapted from the mascot in the same teammate's [anxchywl/Shumy](https://github.com/anxchywl/Shumy), at their request.

We also use services we did not build: Overpay for the model, a public light server for chain data, zecblock.com for the audit and CoinGecko for the ZEC price in the top-up. The 402 layout comes from x402. The agent skills `frontend-design` and `webapp-testing` in `.claude/skills/` are third-party and carry their license files.

## Team

| Who | Lane |
|---|---|
| Maxim Egof ([@anxchywl](https://github.com/anxchywl)) | API, Overpay, server, coordination and merging |
| Askar Shilderkhan ([@Askaaarrr](https://github.com/Askaaarrr)) | Zcash: wallets, payment matching, agent, top-up, audit |
| Nursultan Ramazanov ([@qwavy](https://github.com/qwavy)) | Interface: pages, design, video |

## Submitted version and demo

- Application: [z402.anxchywl.dev](https://z402.anxchywl.dev), on testnet
- Demo video (2:58): [t.me/zcashkz/595/1847](https://t.me/zcashkz/595/1847)
- Submitted commit: the one named in the submission form. The live site runs `530e253`; the only change after it is this section of the README.

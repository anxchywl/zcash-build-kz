# Use Zatoll in your own API

Back to the [README](../README.md#use-it-in-your-own-api).

`withPaywall` wraps a Next.js App Router `POST` handler. This is the whole file behind the first paid route, [web/src/app/api/summarize/route.ts](../web/src/app/api/summarize/route.ts):

```ts
import { SummarizeRequestSchema, withPaywall, type PaywallHandler, type SummarizeRequest } from "@/features/paywall";
import { getOverpayClient, redact, summaryPrompt } from "@/features/overpay";
import { env } from "@/lib/env";

/** One summary from Overpay. The paywall answers 502 on a throw or empty output and keeps the payment for a retry. */
const summarize: PaywallHandler<SummarizeRequest> = async (_req, { call, body }) => {
  const { text, redacted } = redact(body.text);
  const result = await getOverpayClient().infer({ callId: call.id, model: env().OVERPAY_MODEL, prompt: summaryPrompt(text) });
  return { output: result.output, model: result.model, costCents: result.costCents, overpayOrderId: result.orderId, redacted };
};

export const POST = withPaywall(summarize, {
  route: "summarize",
  priceZat: env().PRICE_ZAT,
  schema: SummarizeRequestSchema,
  description: "One summary",
});
```

Your handler gets the body after your zod `schema` has validated it, and the call. It returns `{ output, model, costCents }`; the other fields are optional. It runs only once the payment is seen, and only once per call. The options are `route` (the path is `/api/<route>`), `priceZat` (whole zatoshi), `schema`, `description`, and two not shown: `minConfirmations` (default 0 on testnet, 1 on mainnet) and `ttlSeconds` (default 600). The second paid route, [translate/route.ts](../web/src/app/api/translate/route.ts), is the same few lines with another prompt and one more field in the schema.

A route needs no AI and no Overpay. [inspect/route.ts](../web/src/app/api/inspect/route.ts) sells a check of one Zcash address or `zcash:` payment link: network, address kind, amount, memo, and why our agent would refuse to pay it. It reads the prefix and the link format, not the address checksum. Any other text, a viewing key too, gets a 400 before any payment. To call it with the agent, quote the link:

```bash
npm run agent -- --url http://localhost:3000/api/inspect --text "zcash:<address>?amount=0.001"
```

**Files to copy** into a Next.js 15 app with TypeScript, zod 4 and the `@/*` path alias for `src/*`. It is not an npm package.

| Copy | What it does |
|---|---|
| [web/src/features/paywall/](../web/src/features/paywall/) | `withPaywall`, the 402 body and header, the price list |
| [web/src/features/payments/](../web/src/features/payments/) | the call store, payment matching, the state of each call |
| [web/src/lib/zcash/](../web/src/lib/zcash/) | the chain client behind `getChainClient()`: zecd or fixture, ZIP-321, memo, address, zatoshi |
| [web/src/lib/env.ts](../web/src/lib/env.ts), [web/src/lib/rate-limit.ts](../web/src/lib/rate-limit.ts) | settings, and the 10 calls a minute per address. `env.ts` also lists the Overpay, agent and top-up settings; trim it to the ones you use |
| [web/fixtures/chain/default.json](../web/fixtures/chain/default.json) | the data that fixture mode serves |

To list a route in `/.well-known/zatoll.json`, add it to [web/src/app/api/paid-routes.ts](../web/src/app/api/paid-routes.ts) and copy [the price list route](../web/src/app/.well-known/zatoll.json/route.ts). The `200` answer links to `/calls/<callId>`; copy [web/src/app/calls/](../web/src/app/calls/) and [web/src/features/receipt/](../web/src/features/receipt/) if you want that page.

**Settings it needs**, in `.env`:

| Variable | Value |
|---|---|
| `ZCASH_NETWORK` | `test` (default) or `main` |
| `CHAIN_SOURCE` | `zecd` for real payments; `fixture` (default) to try it without a wallet |
| `ZECD_RPC_URL`, `ZECD_HEALTH_URL`, `ZECD_WALLET`, `ZECD_RPC_USER`, `ZECD_RPC_PASSWORD` | your watch-only zecd daemon, as `web/infra/zecd/setup.sh` prints them. On mainnet the server reads the `ZECD_MAIN_WATCH_*` set instead |
| `REQUEST_HASH_KEY` | at least 32 characters; keys the stored hash of each request |
| `DATA_DIR` | where the call store is written, default `.data` |

## Pay for the model with what calls earn

Testnet and mainnet never mix. Testnet coins (TAZ) have no value, so testnet earnings on the dashboard are nominal. Overpay takes only mainnet ZEC. `web/infra/zecd/setup.sh main` creates a mainnet `treasury` wallet that can spend, and a watch-only copy that the server reads when `ZCASH_NETWORK=main`. The top-up runs from the command line, never from the web server:

```bash
npm run topup -- --from-calls <callId>
```

This shows a plan and pays nothing. Only the same line with `--send` at the end moves money, and a person runs it. It sends what the named mainnet calls earned, minus the network fee, once their payments have 10 confirmations. It does nothing while the Overpay balance is at or above `TOPUP_THRESHOLD_CENTS`.

# Spec: Zatoll, shielded pay per call

Name: **Zatoll** (zatoshi plus toll). The working name was z402, which another project with the same purpose already uses; the memo prefix `z402:` and code identifiers keep the old name so recorded payments stay valid.

One line: an HTTP 402 paywall for APIs that AI agents call, so an agent can pay for each call in shielded ZEC with no account, no API key and no card, and nobody watching the chain learns which APIs it buys. The 402 body and the `X-PAYMENT` header follow the x402 layout with a new `zcash-shielded` scheme, without a facilitator (see "How z402 differs from x402").
Category: VI Developer Tools and Infrastructure. Challenge: Overpay "Open for Business" (the demo service sells Overpay inference for ZEC, prices each call from Overpay's cost, and loads its Overpay credits with ZEC).

## User and problem
- **Who.** A developer who sells an API (a summariser, a translator, a data lookup) and wants agents to pay per call. And the agent author who wants their agent to buy calls on its own.
- **Pain today.** A paid API needs a human: sign up, add a card, copy a key into the agent. HTTP 402 payment schemes exist (x402 on public chains), but every payment is public: who pays, whom, how much and how often. A company's agent spending pattern is readable by anyone, competitors included.
- **Our answer.** The same 402 flow on shielded Zcash, Orchard only. The payer, the amount and the memo stay encrypted on chain (the fee, the number of actions and the time stay visible); the API server only holds a viewing key, so it can see that it was paid but cannot spend, and it never republishes what that key reveals.

## Core flow
1. The agent calls `POST /api/summarize` with no payment. The paywall creates a call with a fresh Orchard-only unified address and answers `402` with an x402 body: `accepts[0]` has scheme `zcash-shielded`, network `zcash-testnet`, `maxAmountRequired` in zatoshi, `payTo`, and in `extra` the ZIP-321 URI, memo `z402:<callId>`, the ZIP-317 fee hint and the expiry.
2. The agent pays the URI from shielded funds in its own wallet (our agent SDK does it with a testnet zecd wallet pre-split into 12 notes, so calls and video retakes can run back to back; a human can scan the QR on `/try` with Zingo). Price 100000 zat plus the 10000 zat ZIP-317 fee.
3. The paywall reads the watch-only wallet through `ChainClient`. The payment is matched by address. At 0 confirmations (mempool, about 3 s in spike 1) the call is `seen`, which is enough for calls up to 0.01 ZEC.
4. The agent retries with header `X-PAYMENT` (base64url JSON `{ x402Version: 1, scheme: "zcash-shielded", network, payload: { callId } }`). The paywall checks the call is paid, runs the handler once, stores the result and returns `200` with the summary and a receipt. A second retry returns the stored result; it never runs the model twice.
5. The handler asks a model through Overpay (`POST /orders`, poll until `delivered`) and records the real cost, so the dashboard shows the margin per call. Overpay credits are paid in ZEC: when the balance falls under a threshold, the operator top-up script sends ZEC on mainnet to the Overpay allowance address. On testnet the earned TAZ has no value; the one mainnet call (must-have 5) is the real sale, and its earnings fund the top-up. The README and the video say so.

## Must-haves (5)
1. **The paywall.** `withPaywall(handler, { route, priceZat })` for Next.js route handlers: x402 body with a fresh Orchard-only address per call, detection through the viewing key at 0-conf, no transparent receiver (so no fully public payment to a call address), one paid call serves one result, idempotent retry. Live on testnet.
2. **The paying agent.** `payingFetch()` SDK and `npm run agent`: it gets the 402, pays with a real testnet transaction, retries and prints the answer from a real Overpay order. End to end, no mocks in the demo path.
3. **The operator view and the self-funding loop.** `/try` (pay by QR as a human), `/dashboard` behind the operator token (calls, earned ZEC, AI cost, margin labelled "testnet, nominal", Overpay balance), `/calls/[id]` public receipt with no address, memo or txid, and `npm run topup` that loads Overpay credits from a mainnet wallet with a tiny real amount.
4. **The payment audit.** `docs/evidence.json` lists only the team's own demo payments (testnet calls the team paid itself, the mainnet top-up) with txid, height, amount, callId, our demo memo and Overpay order id. We publish these on purpose as evidence; the web app's rule of never republishing what the viewing key reveals is about other people's payments, and the export never includes a third-party call. Level 1 proves each txid is mined at the stated height; only `--decrypt` proves it paid that call. `npm run audit:payments` re-checks every entry: by default with no daemon and no key, through a public endpoint (each txid exists, is mined at the stated height); with `--decrypt`, operator only, through a watch-only zecd wallet `audit` imported from our own viewing key (amount and memo match). A judge runs the first level in a minute. No viewing key is published anywhere, in the repo or outside it.
5. **One real sale on mainnet.** The same gateway runs once with `ZCASH_NETWORK=main`: the server reads `treasury_watch`, a watch-only import of the `treasury` wallet's UFVK on a mainnet zecd, so it stays watch-only. The treasury starts empty. Max pays one summarize call from his own shielded mainnet wallet through the `/try` QR. After 10 confirmations `npm run topup -- --from-calls <id>` prints the plan, and a human then runs the same line with `--send`, which spends what that call earned, and only that, to the Overpay allowance address (3 confirmations on the Overpay side). It runs in the checkout that served the call, with the gateway stopped (one store file, no lock), and with `TOPUP_THRESHOLD_CENTS` set above the live balance. The Overpay loop is then closed with real money: a stranger could have paid that call.

## Nice-to-haves, in order
1. MCP server exposing `pay_and_call` so Claude or another agent can use any Zatoll API as a tool.
2. Price-based confirmations: calls over 0.01 ZEC wait for 1 confirmation.
3. Russian and Kazakh copy for `/try`.

## Non-goals
- Our own wallet or our own shielded send code. The agent pays through zecd's `z_sendmany`; humans use Zingo or Zkool.
- Accounts, API keys, subscriptions or prepaid balances on our side.
- Refunds. An underpaid or late call is shown honestly; refunds are a README limitation.
- Any spending from the web server. The web server is watch-only.

## Zcash integration
| What | How | Network | Guarantee from Zcash | Depends on us or a third party |
|---|---|---|---|---|
| Payment request | ZIP-321 URI in the 402 body and as a QR | testnet; one call on mainnet | standard any wallet can read | us |
| Address per call | `ChainClient.newAddress()`, a diversified unified address of one account with an Orchard receiver only | testnet | shielded addresses never appear on chain; payers who compare their addresses cannot link calls; matching by address survives an edited memo; no transparent receiver, so no public payment | zecd |
| Detection | watch-only wallet from a UFVK, `listIncoming({ address })`, 0-conf | testnet | the server sees amount and memo, cannot spend | zecd, `testnet.zec.rocks` |
| Memo | `z402:<callId>`, at most 512 bytes | testnet | encrypted to the receiver | us |
| Agent payment | zecd spending wallet `agent`, shielded notes only (strictest privacy policy zecd accepts), `z_sendmany`, then `z_getoperationstatus`; wallet pre-split into 12 notes | testnet | shielded sender and amount; ZIP-317 fee visible | zecd |
| Real sale | the gateway with `ZCASH_NETWORK=main` reads `treasury_watch` (watch-only UFVK import of `treasury`); one call paid from Max's own wallet | mainnet, one call of about 0.003 ZEC | shielded payer and amount | zecd, a mainnet light server |
| Self-funding | top-up script spends the treasury, which holds only that call's earnings, to Overpay's allowance `u1` address after 10 confirmations; Overpay credits after 3 | mainnet | shielded transfer | Overpay, zecd |

## Threat model
| Asset | Who can see it | What protects it | What still leaks |
|---|---|---|---|
| Which agent pays which API | nobody on chain | shielded notes (zecd puts new notes in the newest shielded pool even for Orchard-receiver addresses; say "shielded notes", never "Orchard notes"), fresh address per call, public views without address, memo or txid | the API server sees the agent's IP and timing; Overpay and the model provider see the prompt; the fee, action count and block time are public |
| Payment amount and memo | the API operator (viewing key) | note encryption | the operator knows every call it sold |
| The operator's funds | nobody | the web server holds a viewing key only; spending keys live in zecd wallets used by CLI scripts | the server's key is a UFVK, because zecd 0.11.0-rc1 imports only `init --ufvk` (spike 1): a stolen key reveals every incoming payment with amount and memo, and every outgoing spend of that wallet with recipient and memo. The testnet paywall wallet never spends, so there it reveals incoming payments. On mainnet `treasury_watch` shares its key with `treasury`, which spends the top-up, so a stolen mainnet key also reveals that one payment to Overpay. An incoming-only key (UIVK) would be narrower; core-2 checks whether zecd accepts one |
| Request and payment timing | the API server, the light server | nothing in the protocol | the server sees when a 402 was issued and when the payment appeared, so it can tie an IP to a transaction by timing; a light server operator sees our query timing too |
| Price | anyone who calls the API | nothing, by design | the 402 body states the price, so the amount of a payment to this API is guessable even though it is encrypted on chain |
| The agent's spending key | the agent's own zecd | key never in our app or repo, only in the agent's zecd datadir | an agent with a key can be drained up to its balance; the SDK enforces `maxZat` per call |
| Overpay API key | the server | `.env` only, spend limit set on the key | a stolen key spends credits up to that limit |
| Prompt text and output | API server, Overpay, model provider | the prompt is never stored (only a keyed HMAC-SHA256 of the request); the output is purged 24 hours after serving (`PURGE_AFTER_HOURS`) | it is not end-to-end private: Overpay and the model provider see it; the README says so |
| Receipt link | anyone it is shared with | the link carries the callId, a bearer reference; the public view shows only status, amounts, height and timing; a retry with the callId still needs the exact original text (request-hash check, 409 otherwise) | whoever holds the link and the text could fetch the result until it is purged |
| Call list and stats | the operator | `OPERATOR_TOKEN` (Bearer or httpOnly cookie) on `/dashboard`, `/api/calls`, `/api/stats`; required when the chain is live | anyone with a call id sees its status and timing, not who paid |
| Light server (`testnet.zec.rocks`) | the server operator of lightwalletd | it never gets keys; trial decryption is local | it sees our daemon's IP and query timing, and could withhold or delay mempool data (a late seen, never a fake paid: the payment must still decrypt with our key) |

**How Zatoll differs from x402.** We follow the x402 layout (`x402Version`, `accepts`, `X-PAYMENT`) so agents that know x402 read our 402 body, but we are not x402-compatible end to end: there is no facilitator, `X-PAYMENT` carries only the `callId` (a bearer reference, no signed payload and no txid), and the server verifies the payment itself by trial decryption with its viewing key. Anyone who learns a callId before the payer retries can claim the paid result; the callId travels only in the 402 body and the retry, over HTTPS.

0-conf trust: a mempool payment can in theory be double spent before it is mined. For calls up to 0.01 ZEC the operator takes that risk for speed; the README states it.

## Architecture
```
web/src/
  app/                      pages and route handlers only, thin
    api/summarize/          demo paid route (api)
    api/calls/, api/calls/[id]/, api/stats/   read routes (api)
    page.tsx, try/, dashboard/, calls/[id]/   pages (ui)
  features/
    payments/               calls: create, refresh from chain, mark served, store (core)
    paywall/                402 challenge, withPaywall, receipts (api)
    stats/                  computeStats for the dashboard (api)
    overpay/                Overpay client, live and fixture (api)
    agent/                  payingFetch SDK and SpendClient over zecd (core)
    topup/                  Overpay top-up logic for the CLI (core)
    audit/                  evidence schema, export and payment audit (core)
    landing/, try/, dashboard/, receipt/      screens (ui)
  lib/zcash/                ChainClient and helpers (core)
  lib/env.ts                env, extended once by the moderator (shared, moderator)
  lib/rate-limit.ts         per-IP limit for challenge creation (api)
  components/ui/            shared UI parts (ui)
web/scripts/agent.ts, topup.ts, evidence.ts, audit.ts    CLIs, run with tsx (core)
docs/evidence.json          real txids from our runs (core-6 writes it); docs/evidence.md the human view (api-5)
web/fixtures/chain/         chain fixtures (core); web/fixtures/api/ API fixtures (moderator, frozen)
```

**Entities.** One zod schema each; files are on `main` and frozen.
- `Call` in `features/payments/schema.ts` (core): `id`, `route`, `network`, `address`, `amountZat`, `memo`, `requestHash`, `minConfirmations`, `createdAt`, `expiresAt`, `payment` (`status`: `requested` | `seen` | `confirmed` | `underpaid` | `expired`; `paidZat`, `txids`, `seenAt`, `confirmedAt`, `height`, `late`), `servedAt`, `result` (`model`, `costCents`, `output`) or null.
- `CallOperator`: `Call` without `requestHash` and `result.output`. Operator routes return it.
- `CallPublic`: `CallOperator` without `address`, `memo` and `payment.txids`. Public routes and the paid response return it.
- `PaymentChallenge` (x402 body), `PaymentPayload` (the decoded `X-PAYMENT` header) and `PaidResponse` in `features/paywall/schema.ts` (api).
- `Stats` in `features/paywall/schema.ts` (api).
- `Topup` in `features/payments/schema.ts` (core): `txid`, `network`, `amountZat`, `amountCents`, `at`.
- `Evidence` in `features/audit/schema.ts` (core-6): `{ generatedAt, entries: [{ kind: "call" | "topup", network, txid, height, amountZat, memo, callId | null, overpayOrderId | null, seenAfterSeconds | null, at }] }`.

**Interfaces between packages.** Frozen once briefs go out.
- `@/features/payments` (core):
  `createCall({ route, amountZat, requestHash, minConfirmations, ttlSeconds }): Promise<Call>`,
  `getCall(id): Promise<Call | null>`, `refreshCall(id): Promise<Call | null>` (reads the chain, updates `payment`),
  `isPaid(call): boolean`, `isPurged(call): boolean`, `markServed(id, result): Promise<Call>`, `listCalls({ limit }): Promise<Call[]>`,
  `recordTopup(t): Promise<void>`, `listTopups(): Promise<Topup[]>`, `toOperator(call): CallOperator`, `toPublic(call): CallPublic`.
  Storage: one JSON file at `web/.data/z402.json` (git-ignored) behind these functions; nobody else touches it.
- `@/features/paywall` (api): `withPaywall(handler, { route, priceZat, minConfirmations? })` wraps `(req, { call }) => Promise<Response>`.
- `@/features/overpay` (api): `getOverpayClient(): OverpayClient` with `infer({ model, prompt }): Promise<{ output, model, costCents, orderId }>`, `balance(): Promise<{ balanceCents }>`, `allowanceAddress(): Promise<{ address, requiredConfirmations }>`. `OVERPAY_SOURCE=fixture` (default) or `live`.
- `@/features/agent` (core): `payingFetch(url, init, { spend, maxZat }): Promise<Response>`; `SpendClient.send({ address, amountZat, memo }): Promise<{ txid }>`.
- HTTP, shapes in `web/fixtures/api/`:
  - `POST /api/summarize` body `{ text }` (1 to 8000 chars). No header: `402` + `PaymentChallenge`. Malformed `X-PAYMENT`: `400`. Header and paid: `200` + `PaidResponse`. Not yet paid: `402` + the same challenge with current `payment.status`. Expired with nothing seen: `410`. Body differs from the paid one: `409`.
  - Operator only (`401` without the token): `GET /api/calls?limit=50`: `{ calls: CallOperator[] }`; `GET /api/stats`: `Stats`; `POST /api/operator/session` `{ token }` sets the httpOnly cookie `z402_operator`.
  - Public: `GET /api/calls/:id`: `CallPublic` or `404`.
- Until a package merges, the route stubs on `main` serve `web/fixtures/api/*.json`, so screens build against the real shapes.

## Stack
Primary path from spike 1: Next.js 15 in `web/`, zecd 0.11.0-rc1 in Docker, light mode against `testnet.zec.rocks`, four daemons so that no credential the server holds can reach a spending wallet: testnet watch daemon (`ZECD_RPC_*`, wallets `watch` and `audit`, read by the server), testnet agent daemon (`ZECD_AGENT_RPC_*`, spending wallet `agent`, used only by `npm run agent`), mainnet spending daemon (`ZECD_MAIN_RPC_*`, wallet `treasury`, used only by `npm run topup`) and mainnet watch daemon (`ZECD_MAIN_WATCH_RPC_*`, wallet `treasury_watch` imported from the treasury UFVK, read by the server in the mainnet run, `ZCASH_NETWORK=main`, `PRICE_ZAT` set at run time so one call covers the 100-cent top-up plus the fee, about 300000 zat). Overpay through plain `fetch` (no SDK, so no new library). CLI scripts run with `tsx --env-file-if-exists=.env` from `web/`. Daemon files live in `web/infra/zecd/`. Client components import only types from `@/features/payments` and `@/features/paywall` (`import type`): their index files pull in `node:fs` through the store. Judge path: (1) `npm run dev` in fixture mode runs every screen in a minute with no daemon or key; (2) `npm run audit:payments` re-checks every txid in `docs/evidence.json` against the chain with no daemon or key; (3) `docs/evidence.md` shows the same entries with explorer links, Overpay order ids and timings; fixtures are recorded from those runs. Fallback if mempool detection fails: detect at 1 confirmation (about 50 s); the flow stays the same.

## Schedule
| When | Core (Askar) | Api (Max) | Ui (Nurs) |
|---|---|---|---|
| Sat 20:00 to 24:00 | core-1, core-3 | api-1, api-2, api-5 skeleton | ui-1, ui-2 on stubs |
| Sat night | core-2 starts once core-1 is merged; agent wallet funded and split; mainnet zecd up with an empty `treasury` and `treasury_watch` | Max has about 0.004 ZEC in his own shielded mainnet wallet | ui-3, ui-4 on stubs |
| Sun 12:00 | **First paid testnet call end to end.** Decide here: 0-conf demo or the 1-confirmation fallback. If behind, `ui-4-receipt` is the first cut | api-3, api-4 merged | screens swap to ui-1 components |
| Sun 13:00 to 15:00 | **The mainnet sale:** gateway in mainnet mode, Max pays one call from `/try`, 10 confirmations (about 13 min), `npm run topup` spends it to Overpay, recorded as a clip; then core-6 evidence and audit; core-5 fixtures (Codex) | README filled from `docs/evidence.json` | ui-5 script timed on fixtures |
| Sun 18:00 | **Code freeze.** Judge and QA on main | | recording on testnet |
| Sun 22:00 | | form sent twice (VI and Overpay) | video posted |

## Demo script (video, 3 minutes)
1. 0:00 to 0:20. The problem in one sentence over the landing page: agents cannot sign up for APIs, and public-chain 402 payments expose every purchase.
2. 0:20 to 1:10. Terminal and `/dashboard` side by side. `npm run agent -- --text "$(cat demo/input.txt)"` prints the 402 challenge, pays 0.001 TAZ, prints "seen after N s" with the real number (or "confirmed at block N" if we fall back to 1 confirmation), prints the summary. The voice never promises a fixed number of seconds. The dashboard row goes requested, seen, served.
3. 1:10 to 1:45. Phone at 375 px on `/try`: paste the same text, scan the QR with Zingo testnet, status seen, summary appears; open the receipt.
4. 1:45 to 2:15. Testnet explorer for the txid: shielded, no sender, no amount, only the fee and time. The receipt's table: what Zcash hides, what still leaks.
5. 2:15 to 2:45. The real sale: a clip recorded by Sunday 15:00, its time on screen. `/try` in mainnet mode ("Live, mainnet"), Max's wallet pays about 0.003 ZEC, the summary arrives; after 10 confirmations `npm run topup` spends exactly that to Overpay, and the credited balance shows. Both txids are in `docs/evidence.json`. The voice says testnet calls are free test money and this one is a real sale that paid for its own AI. The voice says that testnet earnings have no value and the mainnet loop is the real money part.
6. 2:45 to 3:00. The line that makes a route paid: `export const POST = withPaywall(handler, { route: "summarize", priceZat: 100_000, schema: SummarizeRequestSchema, description: "One summary" })`, and the x402 body it returns.

Recording rules: only with `CHAIN_SOURCE=zecd` and `OVERPAY_SOURCE=live`, with the live badge in frame; the agent wallet refilled and split into 12 notes 30 minutes before; fixture data never appears in the video.

Exact inputs: price 100000 zat (0.001 TAZ); demo text in `web/demo/input.txt`, our own paragraph; model `openai/gpt-5-mini`; top-up 100 cents.

## Edge cases by screen
- **`POST /api/summarize`:** empty or whitespace text (400), over 8000 chars (413), non-JSON body (400); retry without paying (402, status requested); paid at 0-conf (200); underpaid (402, `underpaid`, shows the missing zatoshi); overpaid (200, the receipt shows the extra); paid twice (served once, both txids on the receipt); paid after expiry (served, receipt says `late`); expired with nothing seen (410); body changed after paying (409); unknown callId (404); double retry at the same time (one model call, both get the same result); Overpay 402 or timeout (502 with retry advice; the call stays paid and can be retried, never charged twice); model returns empty output (502, retry allowed); prompt injection in the text (it only goes to the model as content, the system prompt says summarise only); more than 10 challenges per minute from one IP (429).
- **Transparent payment** to a call address is impossible (Orchard-only receiver). A payment shielded straight from a transparent address still arrives in Orchard, but its sender and amount are public on chain; the paywall cannot tell it apart from the viewing key alone, so it counts. Our agent SDK pays only from shielded notes, and `/try` and the README tell humans to pay from a shielded balance and say why.
- **Operator routes:** no token (401), wrong token (401, same message), token missing while the chain is live (the server refuses to start the operator routes, 503 with the reason).
- **Chain access:** zecd down (503 and "chain unavailable", never a fake paid); wallet still syncing (`/readyz` false, 503); a reorg drops a seen tx (status goes back to requested; already served stays served and the receipt says so); fixture mode always shows the banner "Fixture data, no payment was made" on `/try`, the dashboard and the receipt, and the README first screen says fixture mode is the supported install.
- **Amounts and memo:** all money is integer zatoshi; ZEC shown with up to 8 decimals; memo always ASCII under 512 bytes; a payment with the wrong memo to the right address still counts (we match by address), the receipt shows the memo it got.
- **`/try`:** empty text, very long Cyrillic and Kazakh text, refresh mid-flow (callId in the URL, text in sessionStorage), back button, two tabs, slow network, QR at 375 px fills the width, copy URI button, "open in wallet" link.
- **`/dashboard`:** no calls yet (empty state with a link to `/try`), 100+ calls, Overpay unreachable (balance shows "unavailable", the rest still works), relative times, numbers right-aligned.
- **`/calls/[id]`:** unknown id, expired, underpaid, served; print layout.
- **Agent CLI:** agent wallet empty (clear error with the faucet link), no spendable note yet because change is unconfirmed (says how long to wait, about 2 minutes, and how to pre-split with `npm run agent -- --split 12`); before paying, the CLI prints the spendable note count and waits for one instead of failing, transparent-only funds (refuses), price over `maxZat` (refuses to pay), opid failure from `z_getoperationstatus` (error, no retry loop), network mismatch (mainnet address on testnet).
- **Top-up CLI:** balance over threshold (does nothing), wallet has only notes under 10 confirmations (waits, says so), Overpay returns no allowance address (stops).

## Packages
| # | Package | Executor | Files owned | Depends on (interface only) |
|---|---|---|---|---|
| core-1 | Calls store and lifecycle | Askar | `features/payments/` except `schema.ts` and `match.ts`; `refresh.ts` as a stub that core-2 takes over | `ChainClient` |
| core-2 | Chain refresh and matching | Askar | `features/payments/match.ts`, `features/payments/refresh.ts`, `lib/zcash/` | core-1 store |
| core-3 | SpendClient and payingFetch | Askar | `features/agent/`, `scripts/agent.ts` | 402 shapes |
| core-4 | Overpay top-up CLI | Askar | `features/topup/`, `scripts/topup.ts` | `OverpayClient`, `SpendClient` |
| core-5 | Real testnet fixtures and daemon setup script | Codex, run by Askar's lead | `fixtures/chain/`, `infra/` | core-2 (a real run to record) |
| core-6 | Evidence export and payment audit | Askar | `features/audit/`, `scripts/evidence.ts`, `scripts/audit.ts`, `docs/evidence.json` | core-2, core-4 (real txids) |
| api-1 | withPaywall middleware | Max | `features/paywall/` except `schema.ts`, `lib/rate-limit.ts` | `@/features/payments` |
| api-2 | Overpay client | Max | `features/overpay/` | none |
| api-3 | Summarize route | Max | `app/api/summarize/`, `demo/` | api-1, api-2 |
| api-4 | Read routes and operator access | Max | `app/api/calls/`, `app/api/stats/`, `app/api/operator/`, `features/stats/`, `lib/operator.ts` | `@/features/payments`, `OverpayClient` |
| api-5 | README, threat model and evidence | Max | `README.md` (repo root), `docs/threat-model.md`, `docs/evidence.md` | all |
| ui-1 | Design system and landing | Nurs | `components/ui/`, `features/landing/`, `app/page.tsx`, `app/layout.tsx`, `app/globals.css` | none |
| ui-2 | Try page | Nurs | `features/try/`, `app/try/` | HTTP shapes |
| ui-3 | Dashboard | Nurs | `features/dashboard/`, `app/dashboard/` | HTTP shapes |
| ui-4 | Receipt page | Nurs | `features/receipt/`, `app/calls/` | HTTP shapes |
| ui-5 | Video script and recording | Nurs | `docs/video.md` | all |

# Agent payments, global top 5 vs Zatoll

Answer: borrow x402-style named headers, L402-style challenge expiry and rate limit, and a discovery file. Skip mandates and card rails. Sources are READMEs only, read 2026-12-20. Anything not on those pages is UNKNOWN. Skyfire, Nevermined and Payman were not read.

## 1. Comparison

| | Who pays whom | Price announced | Verified by | Receipt | Discovery | Controls |
|---|---|---|---|---|---|---|
| x402 (Coinbase) | client to server, on chain | 402 plus base64 `PAYMENT-REQUIRED` header | local, or facilitator `/verify` then `/settle` | `PAYMENT-RESPONSE` header on the 200 | community directories (x402scan, Agentic.Market) | UNKNOWN |
| L402 (Aperture) | client to service, Lightning | 402 with invoice; static or gRPC price server | macaroon plus invoice preimage, bound to the resource | none documented; admin `ListTransactions`, `GetStats` | UNKNOWN | challenges limited to 10 per hour per network, 15 min expiry, `429` with `Retry-After` |
| AP2 (Google) | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | human-present flow exists; details UNKNOWN |
| ACP (OpenAI, Stripe) | buyer to business through an agent; payment tokens | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | idempotency and limits UNKNOWN on the README |
| Cloudflare pay per crawl | crawler owner to site owner; Cloudflare is merchant of record | 402 with pricing, price set per zone | Cloudflare | UNKNOWN | none; closed beta | WAF rules override charging |
| Zatoll | agent to server, shielded ZEC | 402 plus ZIP-321 | own viewing key, no facilitator | public receipt | none yet | MCP spend caps, origin allow-list |

Sources: https://github.com/coinbase/x402 , https://github.com/lightninglabs/aperture , https://github.com/google-agentic-commerce/AP2 , https://github.com/agentic-commerce-protocol/agentic-commerce-protocol , https://developers.cloudflare.com/ai-crawl-control/features/pay-per-crawl/what-is-pay-per-crawl/

x402 minimal paywall is one `paymentMiddleware({ "GET /weather": { accepts: [...], description } })` call plus 4 npm packages (same x402 page).

## 2. Borrow now (judge value over effort)

1. Named, documented headers (1 h, risk low). x402 uses `PAYMENT-REQUIRED`, `PAYMENT-SIGNATURE`, `PAYMENT-RESPONSE`. In Zatoll: document the exact 402 body and header names in a README "Protocol" section, and return a `Zatoll-Receipt` URL header on the 200. Do not rename working headers; only add.
2. Challenge expiry and rate limit (2 h, risk medium). Aperture expires challenges after 15 min and returns `429` with `Retry-After` past 10 per hour per network. In Zatoll: `expires_at` in the 402 body, `429` on the 402 route per IP, a README "Abuse limits" note. Keep the limit loose so the demo never trips.
3. Discovery file (2 h, risk low). x402 relies on third-party directories; there is no standard file. In Zatoll: `GET /.well-known/zatoll.json` listing paid paths, price in zatoshi, network. MCP gets a read-only `list_paid_endpoints` tool that fetches it, so agents learn prices before paying.
4. Merchant stats (1.5 h, risk low). Aperture has `GetStats` and `ListTransactions`. In Zatoll: `GET /api/stats` (calls, zatoshi earned) from existing data, shown on the dashboard.
5. "Price bound to resource" check (1 h, risk low). Aperture binds credentials to the exact resource priced. In Zatoll: confirm the memo or payment id encodes path plus price, and add one unit test that a payment for `/a` is refused on `/b`.

## 3. Say, do not build

- Facilitator mode and multi-chain (x402 `/verify`, `/settle`); we state "no facilitator" as a privacy choice.
- Dynamic pricing server (Aperture `pricesrpc`) and prepaid bundles.
- Mandates, signed human approval, card tokens (AP2, ACP); UNKNOWN details, do not claim them.
- Merchant of record and bot management (Cloudflare).
- Public directory listing like x402scan.

## 4. Positioning

x402 and L402 prove the 402 flow works, but x402 payments are public on chain and L402 payments are Lightning invoices. Zatoll is the same flow with shielded ZEC and no facilitator, so the server and the agent do not leak who paid what. Card-based efforts (AP2, ACP) and Cloudflare need a trusted merchant of record; Zatoll needs only a viewing key.

# Competitors: Zcash x402 and agent payments (2026-12-20)

Answer: three similar projects exist, all with a facilitator or hosted verifier. None is shown to have an AI-credit top-up loop. Hackathon submissions are not publicly visible (buildz.cash counter shows a dash; t.me/s/zcashkz lists none), so no hackathon projects are known: UNKNOWN.

| Project | Flow | Verifier | Privacy | Agent integration | Status |
|---|---|---|---|---|---|
| [cipherpay-x402](https://github.com/atmospherelabs-dev/cipherpay-x402) | 402, pay shielded, retry with credential; or prepaid session with bearer token and balance header | CipherPay facilitator with merchant UFVK | Shielded on chain; facilitator and server see metadata | npm Express-style middleware, Zipher wallet | v0.7.0; tests use synthetic receipts, no funded payments |
| [Kage / zec-shielded-x402](https://github.com/nickthelegend/zec-shielded-x402) | 402, memo nonce, txid and nonce in X-PAYMENT, receipt signed by facilitator | Facilitator with IVK via lightwalletd | Lists leaks honestly (IP, timing, lightwalletd); blind-RSA "Tab" tokens | CLI, MCP server (x402z-mcp), TS client, Express | Testnet, 10 recorded payments, public demo viewing key |
| [oynozan/z402](https://github.com/oynozan/z402) | One deposit per provider, signed cumulative vouchers per call | Hosted facilitator, provider UIVK | Shielded deposit | x402 client scheme, Express, Bazaar catalog, starter paid services | Regtest e2e; "not ready for real money" |
| [zcash-402 (Frontier Compute)](https://gh.r-mj.com/Frontier-Compute/zcash-402) via [search listing](https://www.pkgstats.com/pkg:@frontiercompute/zcash-402) | MCP tools pay_resource, check_balance, verify_receipt | Unverified by me | ZAP1 attestation anchored on mainnet (listing claim) | MCP, npm v0.1.0 | Only seen in search snippets |
| [zshield-mcp](https://claudemarketplaces.com/mcp/steeve-crypto/zshield-mcp) | MCP shielded send | n/a | Spend cap, recipient allow-list | MCP | Testnet beta (listing) |
| [x402 grant proposal](https://forum.zcashcommunity.com/t/grant-application-x402-compatible-payment-bridge-for-private-zec-settlement/54644) | Proposal only | n/a | n/a | n/a | Not built |

## Ideas to borrow (value over effort)

1. Honest "what still leaks" section in README (IP, timing, server sees usage). Kage does it; judges score privacy. 0.5 h, risk none. Source: Kage README.
2. Replay protection and memo nonce bound to one challenge, plus a single-use receipt; state it and test it. 1-2 h if missing, low risk. Source: Kage, cipherpay README.
3. Integer zatoshi only, reject sub-zatoshi and float prices. We already do this per CLAUDE.md; just state it. 0.2 h. Source: cipherpay README.
4. Spend cap and allow-list in the MCP tool (per-call max price, host allow-list). 2-3 h, low risk. Source: Kage Spendguard, zshield listing.
5. Distinct CLI/tool exit or error codes for refused, insufficient funds, already redeemed. 1 h, low. Source: Kage.
6. Block-time expiry and resend window so a lost 200 does not force double pay. 2-3 h, medium risk; README mention only if no time.
7. Prepaid session balance header. 4+ h, medium risk; skip, name as future work. Source: cipherpay.
8. Cumulative vouchers. 8+ h, high risk; skip. Source: z402.
9. Record a few real testnet payments with a published demo viewing key so judges can verify. 1 h, low risk if the key is testnet-only and approved by the team. Source: Kage README.

## How to phrase our difference

Zatoll checks payment itself with the seller's own viewing key, so there is no facilitator who sees who pays for what. An agent can pay through an MCP tool, and the ZEC the API earns tops up Overpay AI credits, which closes the loop from earning to spending. We say plainly what stays visible (IP, timing) and we show real testnet payments, not synthetic receipts.

Caveat: my reading of competitor READMEs came from summarised page fetches, not cloned code.

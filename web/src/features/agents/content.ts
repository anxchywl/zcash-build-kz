import type { PriceList } from "@/features/paywall";

/** The README block "Use it from an AI agent (MCP)", with this site as the allowed origin. */
export function mcpConfig(origin: string): string {
  return `{
  "mcpServers": {
    "zatoll": {
      "command": "npm",
      "args": [
        "--prefix", "/path/to/zcash-build-kz/web", "run", "-s", "mcp", "--",
        "--allow-origin", ${JSON.stringify(origin)},
        "--max-zat", "200000",
        "--session-zat", "1000000"
      ]
    }
  }
}`;
}

/** The first paid route, asked without payment and then with the call id from the 402. */
export function curlExample(origin: string, list: PriceList): string {
  const path = list.paid[0]?.path ?? "/api/summarize";
  const payment = JSON.stringify({ x402Version: list.x402Version, scheme: list.scheme, network: list.network, payload: { callId: "%s" } });
  // short lines: the body and the call id must be in sight without scrolling
  const call = [`curl -i -X POST ${origin}${path}`, "-H 'content-type: application/json'", `-d '{"text":"Zcash keeps payments private."}'`];
  return [
    "# 1. ask without payment: 402 with the price, a fresh address and accepts[0].extra.callId",
    call.join(" \\\n  "),
    "",
    "# 2. pay accepts[0].extra.uri from your wallet, then send the same request with the call id",
    "CALL_ID=your-call-id",
    `PAYMENT=$(printf '${payment}' "$CALL_ID" \\`,
    "  | base64 | tr '+/' '-_' | tr -d '=\\n')",
    [...call, '-H "X-PAYMENT: $PAYMENT"'].join(" \\\n  "),
  ].join("\n");
}

export const CAPS = [
  { flag: "--allow-origin", text: "The only origins the agent may call and pay; repeat the flag for more, and redirects are not followed." },
  { flag: "--max-zat", text: "The most one call may cost, network fee included; the model can lower it but never raise it." },
  { flag: "--session-zat", text: "The most all calls of one server process may spend until it stops, counting a payment with an unknown outcome as spent." },
];

export const TESTNET_SETUP_URL = "https://github.com/anxchywl/zcash-build-kz#testnet-setup";

// The comparison and the cost say the same as the README: when one changes, change the other.

import { groupDigits as grouped } from "@/components/ui/format";

/** Zatoll is a paywall for any route; the two AI routes on the live site are only its demos. */
export const ANY_ROUTE =
  "Works with any API route, for example a search, a data feed, a file conversion, a scraper, or an image or model endpoint. The live demos are inspect, which reads a Zcash address with no AI, and summarize and translate.";

export const OWN_API_URL = "https://github.com/anxchywl/zcash-build-kz#use-it-in-your-own-api";

export const ROUTE_FILE = "app/api/count/route.ts";

export const ROUTE_CODE = `import { z } from "zod";
import { withPaywall } from "@/features/paywall";

const Body = z.object({ text: z.string().min(1).max(8000) });

export const POST = withPaywall(
  async (_req, { body }) => ({
    output: String(body.text.trim().split(/\\s+/).length),
    model: "word-count",
    costCents: 0,
  }),
  {
    route: "count",
    priceZat: 100_000,
    schema: Body,
    description: "One word count",
  },
);`;

/**
 * A real 402 from the live site, December 19, 2026 (UTC), with some fields left out and the
 * address shortened. Nobody paid this call, the retry is what `features/agent` sends.
 */
export const EXCHANGE_CODE = `POST /api/summarize
{"text":"Zcash shields the sender, the recipient and the amount of a payment."}

HTTP/2 402
{
  "x402Version": 1,
  "error": "Payment required: 0.001 TAZ to a shielded address, one per call",
  "accepts": [{
    "scheme": "zcash-shielded",
    "network": "zcash-testnet",
    "maxAmountRequired": "100000",
    "payTo": "utest1ch2w...wgze47ge",
    "extra": {
      "callId": "s8ef25oepg2v",
      "memo": "z402:s8ef25oepg2v",
      "minConfirmations": 0
    }
  }]
}

# the agent pays 100000 zat to payTo from its own wallet, then asks again

POST /api/summarize
X-PAYMENT: this JSON in base64url
{"x402Version":1,"scheme":"zcash-shielded","network":"zcash-testnet",
 "payload":{"callId":"s8ef25oepg2v"}}

{"text":"Zcash shields the sender, the recipient and the amount of a payment."}`;

export const STEPS = [
  "The agent calls your route with no payment.",
  "Your route answers 402 with a price and a fresh shielded address for this call.",
  "The agent pays from its own wallet. Your server sees the payment with a viewing key, which cannot spend.",
  "The agent retries with the call id and gets the result. One paid call serves one result.",
];

export const COMPARISON = {
  columns: ["Payer visible on chain", "Amount visible on chain", "Account needed", "Who checks the payment"],
  rows: [
    { label: "Zatoll", href: null, cells: ["No", "No", "None", "Your server, with its own viewing key"] },
    {
      label: "x402 on public chains",
      href: "https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_evm.md",
      cells: ["Yes", "Yes", "None for the payer", "A facilitator or your server"],
    },
    {
      label: "CipherPay x402",
      href: "https://github.com/atmospherelabs-dev/cipherpay-x402",
      cells: ["No", "No", "The seller has a CipherPay API key", "CipherPay, with the seller's viewing key"],
    },
    {
      label: "Kage",
      href: "https://github.com/nickthelegend/zec-shielded-x402",
      cells: ["No", "No", "None for the payer", "A facilitator, with the seller's incoming viewing key"],
    },
    {
      label: "oynozan/z402",
      href: "https://github.com/oynozan/z402",
      cells: [
        "No, the deposits are shielded",
        "Deposits are hidden, calls are not on chain",
        "The seller registers with the facilitator",
        "A facilitator, by signed vouchers",
      ],
    },
  ],
};

export const COMPARISON_SOURCE =
  "From each project's own documentation, read on December 19, 2026. We have not run them. oynozan/z402 is a separate project, not related to Zatoll.";

export const COST = [
  { figure: `${grouped(100_000)} zat`, label: `the price of the demo summary route on this testnet site, 0.001 TAZ. Each route sets its own price: our mainnet sale ran at ${grouped(300_000)} zat, 0.003 ZEC, to cover its Overpay top-up` },
  { figure: `${grouped(10_000)} zat`, label: "the network fee the payer adds; visible on chain, the amount is not" },
  { figure: "12 calls", label: "about what one wallet split into 12 notes pays every 2 minutes, while its change confirms" },
];

/** The first lines of the exchange, up to the end of the price, before "Show the full exchange". */
export const TRACE_LINES = 12;

// The comparison and the cost say the same as the README: when one changes, change the other.
export const HERO_CODE = `export const POST = withPaywall(handler, {
  route: "summarize", priceZat: 100_000,
  schema: SummarizeRequestSchema,
  description: "One summary",
});`;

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

export const COST =
  "The payer adds a 10000 zat network fee to a 100000 zat call. The fee is visible on chain, the amount is not. The fee is 10 percent at this price and less at higher prices. One agent wallet split into 12 notes pays for about 12 calls every 2 minutes, while its change confirms.";

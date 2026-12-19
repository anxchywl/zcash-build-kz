// Same content as the README: when one changes, change the other.
export const HERO_CODE = `export const POST = withPaywall(handler, {
  route: "summarize", priceZat: 100_000,
  schema: SummarizeRequestSchema,
  description: "One summary",
});`;

export const ROUTE_CODE = `import { SummarizeRequestSchema, withPaywall } from "@/features/paywall";
import { handler } from "./handler";
export const POST = withPaywall(handler, {
  route: "summarize", priceZat: 100_000, schema: SummarizeRequestSchema, description: "One summary",
});`;

export const STEPS = [
  "The agent calls your route with no payment.",
  "Your route answers 402 with a price and a fresh shielded address for this call.",
  "The agent pays from its own wallet. Your server sees the payment with a viewing key, which cannot spend.",
  "The agent retries with the call id and gets the result. One paid call serves one result.",
];

export const COMPARISON = {
  columns: ["Zatoll", "x402 on public chains", "CipherPay x402 on Zcash"],
  rows: [
    { label: "Payer visible on chain", cells: ["No", "Yes", "No"] },
    { label: "Amount visible on chain", cells: ["No", "Yes", "No"] },
    {
      label: "Account needed",
      cells: ["None", "None to pay. Some facilitators ask the seller for one", "The seller registers for an API key"],
    },
    {
      label: "Who checks the payment",
      cells: [
        "Your server, with its own viewing key",
        "Your server or a facilitator",
        "CipherPay, with the viewing key you give it",
      ],
    },
  ],
};

export const CIPHERPAY_URL = "https://github.com/atmospherelabs-dev/cipherpay-x402";

export const COST =
  "The payer adds a 10000 zat network fee to a 100000 zat call. The fee is visible on chain, the amount is not. The fee is 10 percent at this price and less at higher prices. One agent wallet split into 12 notes pays for about 12 calls every 2 minutes, while its change confirms.";

import { env } from "@/lib/env";
import { buildPaymentUri, formatZec, type Network } from "@/lib/zcash";
import type { Call } from "@/features/payments";
import { PaymentChallengeSchema, SCHEME, X402_VERSION, type PaymentChallenge } from "./schema";

/** ZIP-317 fee for a 2-action Orchard send; the payer adds it on top of the price. */
export const FEE_HINT_ZAT = 10_000;

export function toZcashNetwork(network: Network): "zcash-testnet" | "zcash-mainnet" {
  return network === "main" ? "zcash-mainnet" : "zcash-testnet";
}

function missingZat({ payment, amountZat }: Call): number {
  return payment.status === "underpaid" ? Math.max(amountZat - payment.paidZat, 0) : 0;
}

export function toChallenge(call: Call, description: string): PaymentChallenge {
  return PaymentChallengeSchema.parse({
    x402Version: X402_VERSION,
    // testnet coins are TAZ; `asset` stays "ZEC" as the x402 field names the coin, not the network
    error: `Payment required: ${formatZec(call.amountZat)} ${call.network === "main" ? "ZEC" : "TAZ"} to a shielded address, one per call`,
    accepts: [
      {
        scheme: SCHEME,
        network: toZcashNetwork(call.network),
        maxAmountRequired: String(call.amountZat),
        resource: `/api/${call.route}`,
        description,
        mimeType: "application/json",
        payTo: call.address,
        maxTimeoutSeconds: Math.max(call.expiresAt - call.createdAt, 1),
        asset: "ZEC",
        extra: {
          callId: call.id,
          network: call.network,
          source: env().CHAIN_SOURCE,
          // Underpaid: the URI asks only for the remainder, so the wallet pays exactly what is missing.
          uri: buildPaymentUri({ address: call.address, amountZat: missingZat(call) || call.amountZat, memo: call.memo }, call.network),
          memo: call.memo,
          feeHintZat: FEE_HINT_ZAT,
          minConfirmations: call.minConfirmations,
          expiresAt: call.expiresAt,
          status: call.payment.status,
          missingZat: missingZat(call),
          statusUrl: `/api/calls/${call.id}`,
        },
      },
    ],
  });
}

/** WWW-Authenticate of every 402, so a client can find the payment link without knowing our body. */
export function authenticateHeader({ accepts: [{ extra }] }: PaymentChallenge): string {
  return `Zcash-ZIP321 uri="${extra.uri}", call="${extra.callId}"`;
}

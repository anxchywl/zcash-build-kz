import { PAYMENT_HEADER, PRICE_LIST_PATH, SCHEME, X402_VERSION, type PaymentPayload } from "@/features/paywall";

type Network = PaymentPayload["network"];
/** One real request that the paywall refuses. "own" sends the server's network, "other" the other one. */
export type Probe = { id: string; label: string; expect: string; send: "own" | "other"; headers: Record<Network, string> };
export type ProbeSetup = { headerName: string; priceListPath: string; text: string; probes: Probe[] };

// A valid id shape that no call gets: ids are 12 random lowercase letters and digits.
export const UNKNOWN_CALL_ID = "000000000000";

function header(callId: string, network: Network): string {
  const payload: PaymentPayload = { x402Version: X402_VERSION, scheme: SCHEME, network, payload: { callId } };
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

const both = (callId: string) => ({ "zcash-testnet": header(callId, "zcash-testnet"), "zcash-mainnet": header(callId, "zcash-mainnet") });

/** Only refusals withPaywall really makes, in the order it checks them. */
export function refusalProbes(paidCallId: string | null): ProbeSetup {
  const probes: Probe[] = [];
  if (paidCallId) {
    probes.push({
      id: "reuse",
      label: "Reuse a paid call for another text",
      expect: `Sends paid call ${paidCallId} from the table above with a new text. Expected: 409 on the live site, which holds that call; 404 on a copy that does not.`,
      send: "own",
      headers: both(paidCallId),
    });
  }
  probes.push(
    {
      id: "unknown",
      label: "Claim a call that does not exist",
      expect: `Sends call id ${UNKNOWN_CALL_ID}, which this server never issued. Expected: 404.`,
      send: "own",
      headers: both(UNKNOWN_CALL_ID),
    },
    {
      id: "network",
      label: "Pay with coins of the other network",
      expect: "Sends a payment header for the network this server does not run on. Expected: 400.",
      send: "other",
      headers: both(paidCallId ?? UNKNOWN_CALL_ID),
    },
  );
  return { headerName: PAYMENT_HEADER, priceListPath: PRICE_LIST_PATH, text: "A different text than the one this call was paid for.", probes };
}

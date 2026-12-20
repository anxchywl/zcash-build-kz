import { z } from "zod";
import { addressKind, addressNetwork, checkAddress, formatZec, parsePaymentUri, type Network } from "@/lib/zcash";

/** Anything else is refused before the 402, so nobody pays to learn that a text is not Zcash. */
export const InspectRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .max(4000)
    .regex(/^(?:zcash:\S+|[A-Za-z0-9]{30,})$/, "is not a Zcash address or a zcash: payment link"),
});

const REFUSALS = {
  "wrong-network": "the address is for the other network",
  "not-unified": "only unified addresses are paid here: paying this one would show the amount in public",
  malformed: "this is not a complete Zcash address",
};

const RECEIVERS = {
  unified: "not listed: they are packed inside a unified address, and only its prefix is read here",
  sapling: "sapling",
  transparent: "transparent",
  unknown: null,
};

type Payment = {
  amountZat: number | null;
  amountZec: string | null;
  memo: string | null;
  label: string | null;
  message: string | null;
};

function readLink(link: string, network: Network): { payment: Payment | null; problem: string | null } {
  try {
    const { amountZat, memo = null, label = null, message = null } = parsePaymentUri(link, network);
    const amount = amountZat > 0 ? { amountZat, amountZec: formatZec(amountZat) } : { amountZat: null, amountZec: null };
    return { payment: { ...amount, memo, label, message }, problem: null };
  } catch (err) {
    const problem = err instanceof URIError ? "the label or message is not valid percent encoding" : (err as Error).message;
    return { payment: null, problem };
  }
}

/** What an address or a ZIP-321 link says, and whether our agent, which pays unified addresses only, would take it. */
export function inspect(text: string, serverNetwork: Network) {
  const isLink = text.startsWith("zcash:");
  const address = isLink ? text.slice("zcash:".length).split("?", 1)[0] : text;
  const network = addressNetwork(address);
  const kind = addressKind(address, network ?? serverNetwork);
  // a link is read on its own network, so one for the other network still shows its amount and memo
  const { payment, problem } = isLink ? readLink(text, network ?? serverNetwork) : { payment: null, problem: null };
  const check = checkAddress(address, serverNetwork);
  // transparent addresses have capitals, which the check for unified addresses calls malformed
  const reason = check.ok ? null : kind === "transparent" || kind === "sapling" ? "not-unified" : check.reason;
  const refusal = reason ? REFUSALS[reason] : problem;
  return {
    input: isLink ? "payment link" : "address",
    network: network === null ? null : network === "main" ? "mainnet" : "testnet",
    address,
    addressKind: kind,
    receivers: RECEIVERS[kind],
    payment,
    accepted: refusal === null,
    refusal,
    checked: "prefix, network and link format, not the address checksum",
  };
}

import { z } from "zod";
import { addressKind, addressNetwork, checkAddress, formatZec, parsePaymentParams, type Network } from "@/lib/zcash";

// Only addresses we can read. Keys are left out on purpose: a viewing or private key pasted here must not be stored.
const ADDRESS = "(?:utest1|u1|ztestsapling1|zs1|tm|t1|t2|t3)[A-Za-z0-9]{25,}";

/** Anything else is refused before the 402, so nobody pays to learn that a text cannot be read. */
export const InspectRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .max(4000)
    .regex(
      new RegExp(`^(?:${ADDRESS}|zcash:${ADDRESS}(?:\\?\\S*)?)$`),
      "must be a unified, Sapling or transparent Zcash address in its usual case, or a zcash: link to one",
    ),
});

const REFUSALS = {
  "wrong-network": "the address is for the other network",
  "not-unified": "only unified addresses are paid here: paying this one would show the amount in public",
  malformed: "the address has characters that its kind does not use",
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

function readParams(query: string): { payment: Payment | null; problem: string | null } {
  try {
    const { amountZat = null, memo = null, label = null, message = null } = parsePaymentParams(query);
    const amountZec = amountZat === null ? null : formatZec(amountZat);
    return { payment: { amountZat, amountZec, memo, label, message }, problem: null };
  } catch (err) {
    const problem = err instanceof URIError ? "the label or message is not valid percent encoding" : (err as Error).message;
    return { payment: null, problem };
  }
}

/** What an address or a ZIP-321 link says, and whether our agent, which pays unified addresses only, would take it. */
export function inspect(text: string, serverNetwork: Network) {
  const isLink = text.startsWith("zcash:");
  const [address, ...query] = (isLink ? text.slice("zcash:".length) : text).split("?");
  const network = addressNetwork(address);
  const kind = addressKind(address, network ?? serverNetwork);
  const { payment, problem } = isLink ? readParams(query.join("?")) : { payment: null, problem: null };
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

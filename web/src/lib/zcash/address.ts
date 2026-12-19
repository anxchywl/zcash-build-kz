import type { Network } from "./types";

// Prefix checks only: they catch wrong network, wrong pool and obvious typos. The chain client
// does full validation (checksum, receivers) when an address is actually used.
export type AddressKind = "unified" | "sapling" | "transparent" | "unknown";

const PREFIXES: Record<Network, Array<[string, AddressKind]>> = {
  test: [["utest1", "unified"], ["ztestsapling1", "sapling"], ["tm", "transparent"], ["t2", "transparent"]],
  main: [["u1", "unified"], ["zs1", "sapling"], ["t1", "transparent"], ["t3", "transparent"]],
};

export function addressKind(address: string, network: Network): AddressKind {
  const a = address.trim();
  for (const [prefix, kind] of PREFIXES[network]) if (a.startsWith(prefix)) return kind;
  return "unknown";
}

export function addressNetwork(address: string): Network | null {
  const a = address.trim();
  if (addressKind(a, "test") !== "unknown") return "test";
  if (addressKind(a, "main") !== "unknown") return "main";
  return null;
}

export type AddressCheck = { ok: true } | { ok: false; reason: "wrong-network" | "not-unified" | "malformed" };

/** We accept only unified addresses on the configured network. A bare Sapling or transparent
 *  address is refused, because paying it would move the amount across pools in public. */
export function checkAddress(address: string, network: Network): AddressCheck {
  const a = address.trim();
  if (!/^[a-z0-9]+$/.test(a) || a.length < 30) return { ok: false, reason: "malformed" };
  const net = addressNetwork(a);
  if (net === null) return { ok: false, reason: "malformed" };
  if (net !== network) return { ok: false, reason: "wrong-network" };
  if (addressKind(a, network) !== "unified") return { ok: false, reason: "not-unified" };
  return { ok: true };
}

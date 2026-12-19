import type { PaymentRequirements } from "@/features/paywall";

export type SavedCall = { text: string; terms: PaymentRequirements };

const textKey = (id: string) => `z402:text:${id}`;
const termsKey = (id: string) => `z402:terms:${id}`;

// Storage can be full or blocked. The call then still works until the page is reloaded.
const memory = new Map<string, SavedCall>();

export function saveCall(id: string, call: SavedCall): void {
  memory.set(id, call);
  try {
    sessionStorage.setItem(textKey(id), call.text);
    sessionStorage.setItem(termsKey(id), JSON.stringify(call.terms));
  } catch {
    return;
  }
}

export function readCall(id: string): SavedCall | null {
  const kept = memory.get(id);
  if (kept) return kept;
  try {
    const text = sessionStorage.getItem(textKey(id));
    const terms = sessionStorage.getItem(termsKey(id));
    return text && terms ? { text, terms: JSON.parse(terms) as PaymentRequirements } : null;
  } catch {
    return null;
  }
}

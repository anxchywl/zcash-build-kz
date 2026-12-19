import type { PaymentRequirements } from "@/features/paywall";

export type SavedCall = { text: string; terms: PaymentRequirements };

const textKey = (id: string) => `z402:text:${id}`;
const termsKey = (id: string) => `z402:terms:${id}`;

// Storage can be full or blocked. The call then still works until the page is reloaded.
const memory = new Map<string, SavedCall & { savedAt: number }>();
const FRESH_MS = 5_000;

export function saveCall(id: string, call: SavedCall): void {
  memory.set(id, { ...call, savedAt: Date.now() });
  try {
    sessionStorage.setItem(textKey(id), call.text);
    sessionStorage.setItem(termsKey(id), JSON.stringify(call.terms));
  } catch {
    return;
  }
}

/** True right after the server sent these terms, false after a reload or a later visit with back or forward. */
export function isFresh(id: string): boolean {
  const kept = memory.get(id);
  return kept !== undefined && Date.now() - kept.savedAt < FRESH_MS;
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

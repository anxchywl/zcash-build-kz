// Shielded memos hold at most 512 bytes. Limits are in UTF-8 bytes, not characters (Cyrillic is 2 bytes each).
export const MEMO_MAX_BYTES = 512;

export class MemoError extends Error {}

const encoder = new TextEncoder();

export function memoByteLength(text: string): number {
  return encoder.encode(text).length;
}

export function assertMemo(text: string): string {
  const bytes = memoByteLength(text);
  if (bytes > MEMO_MAX_BYTES) throw new MemoError(`memo is ${bytes} bytes; the limit is ${MEMO_MAX_BYTES}`);
  return text;
}

/** ZIP-321 carries the memo as base64url of its bytes, without padding. */
export function memoToBase64Url(text: string): string {
  const b64 = Buffer.from(encoder.encode(assertMemo(text))).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function memoFromBase64Url(value: string): string {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) throw new MemoError("memo is not base64url");
  const bytes = Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (bytes.length > MEMO_MAX_BYTES) throw new MemoError("memo is over 512 bytes");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new MemoError("memo is not valid UTF-8");
  }
}

/** Decode a memo the chain client returns as hex. Trailing zero padding is dropped; binary memos return null. */
export function memoFromHex(hex: string): string | null {
  if (!/^([0-9a-f]{2})*$/i.test(hex)) throw new MemoError("memo is not hex");
  const bytes = Buffer.from(hex, "hex");
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end--;
  if (end === 0) return "";
  // ZIP-302: a first byte of 0xF6 followed by zeros means "no memo"; 0xF5 and above is not text.
  if (bytes[0] === 0xf6 && end === 1) return "";
  if (bytes[0] >= 0xf5) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, end));
  } catch {
    return null;
  }
}

import { readFile } from "node:fs/promises";
import { z } from "zod";
import { CallSchema } from "@/features/payments";
import { NetworkSchema } from "@/lib/zcash";

const CallId = CallSchema.shape.id;
const UnixSeconds = z.number().int().positive();

/** The memo every call asks the payer for. */
export const callMemo = (callId: string | null): string => `z402:${callId}`;

// Strict on purpose: evidence is published, so a field nobody planned for (an address, a prompt)
// is refused instead of passed along.
export const EvidenceEntrySchema = z
  .strictObject({
    kind: z.enum(["call", "topup"]),
    network: NetworkSchema,
    txid: z.string().regex(/^[0-9a-f]{64}$/),
    height: z.number().int().positive(),
    amountZat: z.number().int().positive(),
    /** the memo on chain: z402:<callId>, or null when the payment carries none; null for a top-up */
    memo: z.string().nullable(),
    callId: CallId.nullable(),
    /** the order that answered the call; null for a top-up */
    overpayOrderId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).nullable(),
    /** seconds from issuing the 402 to first seeing the payment, both from the call store */
    seenAfterSeconds: z.number().int().nonnegative().nullable(),
    /** mainnet calls whose earnings a top-up spent; empty for a call */
    fundedByCallIds: z.array(CallId),
    /** unix seconds: when the call was served, or when the top-up was recorded */
    at: UnixSeconds,
  })
  .superRefine((entry, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (entry.kind === "topup") {
      if (entry.callId !== null || entry.memo !== null) fail("a top-up has no callId and no memo");
      return;
    }
    if (entry.callId === null) fail("a call needs a callId");
    if (entry.memo !== null && entry.memo !== callMemo(entry.callId)) fail("the memo of a call is z402:<callId> or null");
    if (entry.overpayOrderId === null) fail("a call needs the Overpay order that answered it");
    if (entry.fundedByCallIds.length > 0) fail("only a top-up can list fundedByCallIds");
  });
export type EvidenceEntry = z.infer<typeof EvidenceEntrySchema>;

export const EvidenceSchema = z
  .strictObject({ generatedAt: UnixSeconds, entries: z.array(EvidenceEntrySchema) })
  .superRefine(({ entries }, ctx) => {
    const seen = new Set<string>();
    const memos = new Map<string, (string | null)[]>();
    const callIds = new Set<string | null>();
    const topups = new Set(entries.filter((e) => e.kind === "topup").map((e) => `${e.network} ${e.txid}`));
    entries.forEach(({ kind, network, txid, callId, memo }, i) => {
      // one transaction may pay two calls, but the same payment must not count twice
      const key = `${network} ${txid} ${callId}`;
      if (seen.has(key)) {
        ctx.addIssue({ code: "custom", path: ["entries", i], message: "the same payment is listed twice" });
      }
      seen.add(key);
      if (kind !== "call") return;
      if (topups.has(`${network} ${txid}`)) {
        const message = "one transaction is listed as a call and as a top-up, so one of them is wrong";
        ctx.addIssue({ code: "custom", path: ["entries", i], message });
      }
      if (callIds.has(callId)) {
        ctx.addIssue({ code: "custom", path: ["entries", i], message: "one call is listed twice" });
      }
      callIds.add(callId);
      const earlier = memos.get(`${network} ${txid}`) ?? [];
      if (earlier.length > 0 && [...earlier, memo].includes(null)) {
        const message = "two calls share a transaction and one has no memo, so one payment could count twice";
        ctx.addIssue({ code: "custom", path: ["entries", i], message });
      }
      memos.set(`${network} ${txid}`, [...earlier, memo]);
    });
  });
export type Evidence = z.infer<typeof EvidenceSchema>;

/** Throws a plain reason that ends with `consequence`, for example "nothing was checked". */
export async function readEvidence(file: string, consequence: string): Promise<Evidence> {
  let raw: string;
  try {
    raw = await readFile(file, "utf8");
  } catch {
    throw new Error(`cannot read the evidence file ${file}; ${consequence}`);
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error(`${file} is empty or not valid JSON; ${consequence}`);
  }
  return parseEvidence(json, file, consequence);
}

export function parseEvidence(value: unknown, name: string, consequence: string): Evidence {
  const parsed = EvidenceSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  const { path: at, message } = parsed.error.issues[0];
  throw new Error(`${name} is not valid evidence at ${at.join(".") || "the top level"}: ${message}; ${consequence}`);
}

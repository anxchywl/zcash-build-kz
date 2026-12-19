import { NextResponse } from "next/server";
import { CallSchema, CallPublicSchema, refreshCall, toPublic } from "@/features/payments";
import { ApiErrorSchema } from "@/features/paywall";
import { seedCall } from "@/lib/fixture-seed";
import { ChainUnavailableError } from "@/lib/zcash";

const IdSchema = CallSchema.shape.id;
const fail = (status: number, error: string, hint?: string) =>
  NextResponse.json(ApiErrorSchema.parse({ error, hint }), { status });

/** Public: anyone with the id sees the call without its address, memo, txids or block height. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = IdSchema.safeParse((await params).id);
  if (!id.success) return fail(400, "A call id is 12 lowercase letters or digits");
  try {
    const call = (await refreshCall(id.data)) ?? seedCall(id.data);
    if (!call) return fail(404, "No call with this id", "Check the link or start a new call");
    return NextResponse.json(CallPublicSchema.parse(toPublic(call)));
  } catch (err) {
    if (err instanceof ChainUnavailableError) return fail(503, err.message, "Try again in a minute");
    throw err;
  }
}

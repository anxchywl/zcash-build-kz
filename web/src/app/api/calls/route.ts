import { NextResponse } from "next/server";
import { z } from "zod";
import { listCalls, toOperator } from "@/features/payments";
import { ApiErrorSchema, CallsListSchema } from "@/features/paywall";
import { withSeed } from "@/lib/fixture-seed";
import { operatorAccess } from "@/lib/operator";
import { ChainUnavailableError } from "@/lib/zcash";

const LimitSchema = z.coerce.number().int().min(1).max(200).default(50);
const fail = (status: number, error: string, hint?: string) =>
  NextResponse.json(ApiErrorSchema.parse({ error, hint }), { status });

/** Operator only: newest calls first, with address, memo and txids but no model output. */
export async function GET(req: Request) {
  const access = operatorAccess(req);
  if (!access.ok) return fail(access.status, access.error, access.hint);
  const limit = LimitSchema.safeParse(new URL(req.url).searchParams.get("limit") ?? undefined);
  if (!limit.success) return fail(400, "limit must be a whole number from 1 to 200");
  try {
    const calls = withSeed(await listCalls({ limit: limit.data })).slice(0, limit.data);
    return NextResponse.json(CallsListSchema.parse({ calls: calls.map(toOperator) }));
  } catch (err) {
    if (err instanceof ChainUnavailableError) return fail(503, err.message, "Check that zecd is running, then reload");
    throw err;
  }
}

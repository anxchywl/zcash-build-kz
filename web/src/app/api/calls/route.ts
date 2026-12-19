import { NextResponse } from "next/server";
import calls from "../../../../fixtures/api/calls.json";
import { CallsListSchema } from "@/features/paywall";

// Stub on main until api-4 lands. Operator only once api-4 adds the token check.
export async function GET() {
  return NextResponse.json(CallsListSchema.parse(calls));
}

import { NextResponse } from "next/server";
import challenge from "../../../../fixtures/api/challenge.json";
import paid from "../../../../fixtures/api/paid.json";
import { CALL_HEADER, PaidResponseSchema, PaymentChallengeSchema } from "@/features/paywall";

// Stub on main until api-3 lands: serves the frozen fixtures so screens build against real shapes.
export async function POST(req: Request) {
  if (req.headers.get(CALL_HEADER)) return NextResponse.json(PaidResponseSchema.parse(paid));
  return NextResponse.json(PaymentChallengeSchema.parse(challenge), { status: 402 });
}

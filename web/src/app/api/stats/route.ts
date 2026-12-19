import { NextResponse } from "next/server";
import stats from "../../../../fixtures/api/stats.json";
import { StatsSchema } from "@/features/paywall";

// Stub on main until api-4 lands.
export async function GET() {
  return NextResponse.json(StatsSchema.parse(stats));
}

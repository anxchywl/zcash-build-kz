import { NextResponse } from "next/server";
import calls from "../../../../../fixtures/api/calls.json";
import { CallsListSchema } from "@/features/paywall";

// Stub on main until api-4 lands.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const call = CallsListSchema.parse(calls).calls.find((c) => c.id === id);
  if (!call) return NextResponse.json({ error: "No call with this id" }, { status: 404 });
  return NextResponse.json(call);
}

import { NextResponse } from "next/server";
import calls from "../../../../../fixtures/api/calls-public.json";
import { CallPublicSchema } from "@/features/payments";

// Stub on main until api-4 lands. Public view: no address, memo or txids.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const call = calls.calls.find((c) => c.id === id);
  if (!call) return NextResponse.json({ error: "No call with this id" }, { status: 404 });
  return NextResponse.json(CallPublicSchema.parse(call));
}

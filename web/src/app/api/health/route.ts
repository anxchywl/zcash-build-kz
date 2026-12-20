import { NextResponse } from "next/server";
import { isModelDown } from "@/features/overpay";
import { ChainUnavailableError, getChainClient } from "@/lib/zcash";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const status = await getChainClient().status();
    return NextResponse.json({ ok: status.ready, chain: status, modelDown: isModelDown() }, { status: status.ready ? 200 : 503 });
  } catch (err) {
    const reason = err instanceof ChainUnavailableError ? err.message : "chain client failed";
    return NextResponse.json({ ok: false, error: reason, modelDown: isModelDown() }, { status: 503 });
  }
}

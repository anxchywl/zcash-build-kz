import { priceList } from "@/features/paywall";
import { PAID_ROUTES } from "../../api/paid-routes";

// the network and the price are settings of the running server, not of the build
export const dynamic = "force-dynamic";

/** Public: what this server sells and for how much. Needs no chain and creates no call. */
export function GET() {
  // indented: people open this link in a browser too
  const body = `${JSON.stringify(priceList(PAID_ROUTES), null, 2)}\n`;
  return new Response(body, { headers: { "content-type": "application/json" } });
}

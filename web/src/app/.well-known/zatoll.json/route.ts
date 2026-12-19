import { priceList } from "@/features/paywall";
import { PAID_ROUTES } from "../../api/paid-routes";

// the network and the price are settings of the running server, not of the build
export const dynamic = "force-dynamic";

/** Public: what this server sells and for how much. Needs no chain and creates no call. */
export function GET() {
  return Response.json(priceList(PAID_ROUTES));
}

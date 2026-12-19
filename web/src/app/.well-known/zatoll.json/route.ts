import { priceList } from "@/features/paywall";
import { POST as summarize } from "../../api/summarize/route";
import { POST as translate } from "../../api/translate/route";

// the network and the price are settings of the running server, not of the build
export const dynamic = "force-dynamic";

/** Public: what this server sells and for how much. Needs no chain and creates no call. */
export function GET() {
  return Response.json(priceList([summarize, translate]));
}

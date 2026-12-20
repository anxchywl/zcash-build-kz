import { POST as inspect } from "./inspect/route";
import { POST as summarize } from "./summarize/route";
import { POST as translate } from "./translate/route";

/** Every paid route, in the order the price list shows them. */
export const PAID_ROUTES = [summarize, translate, inspect];

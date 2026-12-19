import allowance from "../../../fixtures/overpay/allowance-address.json";
import credits from "../../../fixtures/overpay/merchant-credits.json";
import delivered from "../../../fixtures/overpay/order-delivered.json";
import { resultFromOrder } from "./live";
import {
  AllowanceAddressResponseSchema,
  MerchantCreditsResponseSchema,
  OrderResponseSchema,
  type OverpayClient,
} from "./schema";

/** Synthetic Overpay answers in the live shapes: no request leaves the server, no credits are spent. */
export function createFixtureClient(): OverpayClient {
  return {
    async infer({ model }) {
      return resultFromOrder(OrderResponseSchema.parse(delivered).data, model);
    },
    async balance() {
      const core = MerchantCreditsResponseSchema.parse(credits).data.find((c) => c.holder_type === "organization" && c.core);
      return { balanceCents: core?.balance_cents ?? 0 };
    },
    async allowanceAddress() {
      const { data } = AllowanceAddressResponseSchema.parse(allowance);
      return { address: data.address, requiredConfirmations: data.required_confirmations };
    },
  };
}

export class OverpayError extends Error {
  constructor(
    message: string,
    /** Overpay or the model provider is failing, not our key, credits or request. */
    readonly serviceDown = false,
  ) {
    super(message);
  }
}
/** The key is missing, wrong or revoked (401). */
export class OverpayAuthError extends OverpayError {}
/** Credits do not cover the order, or the key's spend limit is reached. */
export class OverpayCreditsError extends OverpayError {
  constructor(
    readonly reason: "insufficient_credits" | "spend_limit_reached",
    message: string,
  ) {
    super(message);
  }
}
/** The order was not delivered in time. */
export class OverpayTimeoutError extends OverpayError {
  constructor(message: string) {
    super(message, true);
  }
}
/** The order ended without usable output: failed, refused by the seller, empty or malformed. */
export class OverpayOutputError extends OverpayError {}

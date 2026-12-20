import type { Problem } from "./api";

type Message = { title: string; help: string };

const MESSAGES: Record<number, Message> = {
  0: { title: "The server did not answer.", help: "Check your connection and try again. Your text is kept." },
  404: { title: "No call with this id.", help: "Check the link, or start a new call." },
  409: {
    title: "This text differs from the one the call was issued for.",
    help: "Send the exact original text to go on with this call.",
  },
  410: {
    title: "This request expired.",
    help: "Do not pay it. If you already did, keep this page open: a late payment still gets its summary.",
  },
  413: { title: "The text is too long.", help: "Shorten it to 8000 characters." },
  429: { title: "Too many requests from your network.", help: "Wait a minute, then try again." },
  502: {
    title: "The model did not return a summary.",
    help: "Your payment is kept and you will not pay again. Try again now, or later with the same text and the link to this page.",
  },
  503: { title: "The Zcash node is unavailable.", help: "Payments cannot be checked right now. Try again in a minute." },
};

export function messageFor({ status, detail }: Problem): Message {
  return (
    MESSAGES[status] ?? {
      title: detail ?? `The server answered with an error (${status}).`,
      help: "Your text is kept. Try again.",
    }
  );
}

/** The same refusal once money has arrived for the call. */
export const DIFFERS_PAID: Message = {
  title: MESSAGES[409].title,
  help: "The payment is kept. Send the exact original text to get the summary.",
};

/** Next to the payment code. The server matches a payment by its one-call address, so a payment with no
 *  memo still counts; the memo only helps the payer. */
export const KEEP_MEMO = "Leave the memo as it is. It lets you find this call in your wallet history.";

/** Wallet help on testnet: a wallet on another server can see the payment later than this site. */
export const WALLET_SERVER = "If your wallet asks for a server, testnet.zec.rocks:443 is the one this site reads.";

/** Near the top of /try: the two routes are examples, the paywall wraps any route. */
export const DEMO_ROUTES = "Summarize and translate are demo routes, and inspect is a demo route that needs no AI. Zatoll puts the same paywall in front of any API route.";

/** Shown before paying, so nobody expects an answer at once. */
export const MODEL_DOWN =
  "The model service is failing right now. If you pay, your payment is kept and you can get the answer later with no second payment.";

export const PURGED: Message = {
  title: "This summary was deleted.",
  help: "The server keeps a summary for 24 hours after serving it. The receipt is still there.",
};

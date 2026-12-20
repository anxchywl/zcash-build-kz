// Condensed from the README tables "What stays private and what still leaks" and "Who must be trusted, and for what".
export const LEAKS = {
  columns: ["Data", "Who can see it", "What still leaks"],
  rows: [
    ["Payer, seller and amount", "Hidden on the public chain", "The 402 states the price, so the amount is easy to guess. The fee, the number of actions and the block time are public."],
    ["Amount and memo of each payment", "The API operator, through the viewing key", "A stolen viewing key shows every incoming payment. It cannot spend."],
    ["Who called the API", "The API server sees the IP address and the time", "The server can tie an IP address to a payment by timing."],
    ["The public receipt", "Anyone with its link", "The amount and the times, but not the address, memo, txid or block height."],
    ["The text you send", "The API server, Overpay and the model provider", "It is not end-to-end private. Obvious secrets are masked first, see below."],
    ["The wallets' network traffic", "The light server, testnet.zec.rocks", "It sees the daemon's IP address and when it syncs or sends."],
  ],
};

export const TRUST = {
  columns: ["Party", "Trusted to", "Not trusted with"],
  rows: [
    ["The Zcash protocol", "Keep payer, seller and amount off the public chain", "Nothing else"],
    ["The API operator", "Serve the call it was paid for, keep the viewing key safe", "Spending: the web server holds no key that can spend"],
    ["Overpay and the model provider", "Run the model on the text and return the answer", "The payment: they never see the Zcash transaction"],
    ["The light server", "Relay blocks and transactions", "Spending or reading memos"],
    ["The payer's agent", "Stay inside its origin list and spend caps", "The seller's word: it checks the 402 against its own limits before it pays"],
  ],
};

// The tags of web/src/features/overpay/redact.ts, in plain words.
export const MASKED = [
  "private keys",
  "Zcash spending and viewing keys",
  "seed phrases",
  "API tokens",
  "card numbers",
  "IBANs",
  "email addresses",
  "long random strings that look like secrets",
];

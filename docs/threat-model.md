# Threat model

What Zatoll protects, who can see what, and what still leaks. This describes the code in this repository. The short version is in the [README](../README.md#what-stays-private-and-what-still-leaks).

## Who is involved

| Party | Holds | Trusted for |
|---|---|---|
| Payer, a person or an agent | its own spending key | nothing on our side |
| API server | a watch-only wallet, the Overpay key, the operator token | serving a paid call, and not misusing what it sees |
| Light server, `testnet.zec.rocks` or `zec.rocks` | no keys | showing the chain completely and honestly |
| Overpay and the model provider | the prompt and the output | handling the text, and returning a result |
| Anyone watching the chain | public data | nothing |

## What is visible on the public chain

Hidden when the payer uses a shielded balance: the sender, the receiver, the amount and the memo.

Public: that a transaction happened, its fee, its number of actions and its block time.

**A payment straight from a transparent address** shows its sender and amount on chain, even though it arrives as shielded notes. The server cannot tell such a payment apart, so it accepts it. Our agent pays only from shielded notes (`FullPrivacy` in zecd). `/try` cannot control which balance a person's wallet uses.

**The price is public.** Anyone can ask the API and read the price in the 402. The amount is encrypted on chain, but someone who knows a payment went to this API can guess it.

## What the API operator sees

- The amount, memo and time of every payment to its wallet, through the viewing key. Not the payer's address or name, unless the payer puts it in the memo.
- The IP address and time of every request. The server knows when it issued a 402 and when the payment appeared, so it can tie an IP address to a transaction. Zatoll does nothing against this. A payer who cares can use Tor or a proxy.
- Which calls came from the same IP address, even though each call has its own address.

The public receipt shows the status, the amount, the times, the model and its cost. It leaves out the address, the memo, the txids and the block height.

This still leaks something. The times show when the payment was seen and confirmed, and block times are public, so they narrow the payment down to the shielded transactions of one block, which on a quiet chain can be a single one. Someone with the receipt link can then guess the txid. The chain still hides the payer, the seller and the amount of that transaction, but the receipt states the amount. Share a receipt link only with people who may know this.

## What a stolen viewing key reveals

The server's watch-only wallet is imported from a unified full viewing key (UFVK), because that is the only import zecd 0.11.0-rc1 offers. Nobody can spend with it. But whoever steals it can read, for the past and the future:
- every incoming payment of that wallet, with amount and memo;
- every outgoing payment of that wallet, with recipient, amount and memo.

On testnet the watched wallet never spends, so the key reveals only incoming payments. On mainnet the watched wallet is a copy of `treasury`, which pays for the top-ups, so a stolen key also reveals the payments to Overpay. An incoming viewing key would reveal less.

We publish no viewing key, so only we can check the amounts in `docs/evidence.json`.

During setup the key is passed to one zecd command as an argument. Other users on that machine could read it in the process list while that command runs.

## Spending keys

- The web server has none. Its daemon holds watch-only wallets, and the spending daemons use other passwords. The setup script checks that the spending daemon refuses the watch daemon's password.
- The agent's key stays in the agent's own zecd folder. Someone who takes over the agent or that machine can spend the whole balance. `--max-zat` limits one call, not the total, so keep little in that wallet.
- The mainnet `treasury` key is used only by `npm run topup`. That command shows a plan. Only `--send` pays, and a person runs it.

## Trust in unconfirmed payments

On testnet a call is served by default when its payment is in the mempool (`minConfirmations: 0`). On mainnet the default is 1: the payment must be in a block first, about 75 seconds on average. A route can set its own number.

- With 0 confirmations, a mempool payment can lose to another spend of the same notes, or expire without being mined. The seller then loses the price of one call plus the cost of the work.
- If that happens after serving, the receipt says the payment is no longer on chain.
- The payer does not carry this risk. A paid call is kept, and a retry does not charge again.
- The server does not ask for more confirmations at higher prices. One block can still be replaced by a longer chain. A route that sells something expensive should set `minConfirmations`, up to 10.

## The light server

The light server gets no keys. Payments are decrypted on our side. It can still:
- see the IP address of the daemon and when it asks for data. A daemon also asks for single transactions to read their memos, which can show which ones matter to it;
- see the agent's transaction arrive from the agent's IP address. If the API server and the agent use the same light server, as in our testnet setup, it sees both sides;
- hide or delay data, so a payment shows up late or not at all;
- lie about what is in the mempool or in a block. We have not shown that a light wallet would reject an invented transaction, so Zatoll trusts this server not to invent one.

When zecd is down or still syncing, the server answers `503` for a call it has not served yet. A call it already served is answered from the store, with the last payment state it knew. It does not treat a call as paid.

## The call id and the receipt link

The `X-PAYMENT` header carries only the call id. The id is 12 random letters and digits, and it acts as a bearer ticket:
- Anyone with the id can open the public receipt.
- To collect the result, they also need the exact request body. The server compares its hash and answers `409` if it differs.
- So someone with both can collect a paid result, also before the payer does, until the output is deleted.

When a paid call fails, the server log names its call id and a short reason, never the text or the output. Keep the call id out of public logs if the text is easy to guess, and serve Zatoll over HTTPS only.

## The text and the output

- The server does not store the text. It stores an HMAC-SHA256 of the request, keyed with `REQUEST_HASH_KEY`, so someone who steals the store cannot test guesses of a text against it without the key too. With no key set, each server process makes a random one; a paid retry after a restart then answers `409`.
- The output is stored so that a retry gets the same answer. It is deleted 24 hours after serving (`PURGE_AFTER_HOURS`). The deletion happens the next time the store is read or written, not on a timer.
- Overpay and the model provider receive the text and produce the output. Their own retention rules apply, and we do not control them.
- The text goes to the model between markers, with an instruction to treat it as content. This lowers the risk of prompt injection and does not remove it. We give the model no tools and no keys.

## The call store

`web/.data/z402.json` holds the address, memo, txids, amount and times of each call, in plain text, with no end date. Only the user that runs the server can read the file. Someone who steals it learns every payment for a call up to that moment, much like with the viewing key.

## Operator access

The call list and the statistics need `OPERATOR_TOKEN`, as a Bearer header or an httpOnly cookie that lasts 12 hours. A missing and a wrong token get the same answer. Sign-in allows 5 tries a minute per address. If the chain is live and no token is set, these routes answer `503`. In fixture mode without a token they are open, because the data is not real.

## Overpay key

It stays on the server. A thief could spend Overpay credits up to the limit set on the key at Overpay. Zatoll does not set or check that limit.

## Limits on abuse

- A caller may create 10 calls a minute per IP address. The address is the last `x-forwarded-for` entry, the one our single proxy adds, so entries a caller sends are ignored. This holds only while the app port is not public. A caller with many IPv6 addresses can still get around it. The counters live in memory, for at most 10000 addresses.
- The body may be 64 KB. The server refuses a larger one by its stated length before reading it, and stops reading when a false or missing length hides the size. The operator sign-in route has no such limit, so set one in the proxy too.
- Reading a receipt is not limited, and it can start a read of the chain. Each read lists all payments of the wallet.
- Every 402 creates a new address and a row in the store, also when nobody pays. Neither is removed.

## Other services that learn something

- `npm run audit:payments` sends the txids in the evidence file to zecblock.com, which sees them with your IP address.
- `npm run topup` asks CoinGecko for the ZEC price and Overpay for the balance and the address to pay.

## What the evidence proves

- **Level 1**, `npm run audit:payments`: a public explorer says each txid is mined at the stated height and whether it is fully shielded: one shielded pool, no transparent input or output. It does not show the amount or that the transaction belongs to Zatoll.
- **Level 2**, with `--decrypt`: our viewing key finds the stated amount and memo in each testnet call. Only we can run it. It skips mainnet payments and top-ups.

## Not covered

- Refunds. They need a person.
- A dishonest seller who takes the payment and returns nothing or a poor answer. The payer has no on-chain protection.
- Outside review. Nobody outside the team has audited Zatoll.

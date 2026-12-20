# Run Zatoll on testnet

This needs Docker, test coins and, for real summaries, an Overpay key. Back to the [README](../README.md#try-it).

1. Start the two testnet daemons, from the repository root. The script prints the variables to set and the agent's address.
   ```bash
   web/infra/zecd/setup.sh
   ```
2. In `web/`, copy `.env.example` to `.env` and fill it in. Never commit `.env`.

   | Variable | Value |
   |---|---|
   | `CHAIN_SOURCE` | `zecd` |
   | `ZECD_RPC_URL`, `ZECD_HEALTH_URL`, `ZECD_WALLET`, `ZECD_RPC_USER`, `ZECD_RPC_PASSWORD` | the watch-only daemon, as printed by the script |
   | `ZECD_AGENT_RPC_URL`, `ZECD_AGENT_WALLET`, `ZECD_AGENT_RPC_USER`, `ZECD_AGENT_RPC_PASSWORD` | the agent's daemon, used only by `npm run agent` |
   | `OPERATOR_TOKEN` | at least 24 characters, protects the dashboard. `openssl rand -hex 24` makes one |
   | `REQUEST_HASH_KEY` | at least 32 characters, keys the stored hash of each request. `openssl rand -hex 32` makes one. Without it every restart makes a new key, and a paid retry after the restart gets a 409 |
   | `OVERPAY_SOURCE`, `OVERPAY_API_KEY` | `live` and your key. Without them the summary is a fixture text, even when the payment is real |

3. Send test coins to the agent's address from the [testnet faucet](https://faucet.testnet.valargroup.dev). Wait for 10 confirmations, about 4 minutes.
4. From `web/`, split the wallet once so calls can run back to back. This sends a real testnet transaction.
   ```bash
   npm run agent -- --split 12
   ```
5. About 2 minutes later, start the app with `npm run dev`. In a second terminal, pay for a call:
   ```bash
   npm run agent -- --text "$(cat demo/input.txt)"
   ```

The agent refuses a call that costs more than 200000 zat with the fee. Change that with `--max-zat`. `--dry-run` shows the price and stops before paying. To pay a Zatoll API on another host, add `--url`.

# Use Zatoll from an AI agent (MCP)

Back to the [README](../README.md#use-it-from-an-ai-agent-mcp).

`npm run -s mcp` is an MCP server over stdio with two tools. `list_paid_endpoints` reads the price list of each API you allow and never pays. `pay_and_fetch` calls a Zatoll-paid route and pays from the agent's own testnet wallet. An agent that speaks MCP, such as Claude Code or Claude Desktop, can use both; so far only our own test client has paid through it, not a language model. Add this to the client's MCP configuration, with your own path and origin:

```json
{
  "mcpServers": {
    "zatoll": {
      "command": "npm",
      "args": [
        "--prefix", "/path/to/zcash-build-kz/web", "run", "-s", "mcp", "--",
        "--allow-origin", "http://localhost:3000",
        "--max-zat", "200000",
        "--session-zat", "1000000"
      ]
    }
  }
}
```

Keep the `-s`. Without it npm prints to the same stream as the protocol. Passwords do not belong in this file: the server reads `web/.env`, as `npm run agent` does. In fixture mode it calls no wallet and labels every `pay_and_fetch` result as simulated, so you can try it without coins.

**A language model decides when to pay.** A web page or an API answer can talk it into a payment you did not want. These limits are the protection, and only the person who starts the server sets them:

| Flag | What it limits | Default |
|---|---|---|
| `--allow-origin` | the only origins the tool may call. Repeat it for more. https, or http on localhost. Redirects are not followed | none, so it is required with `CHAIN_SOURCE=zecd` |
| `--max-zat` | one call, network fee included. The model can lower it and never raise it | 200000 |
| `--session-zat` | all calls of one server process, until it stops. A payment with an unknown outcome counts as spent | 1000000 |

- **The budget belongs to one server process.** It starts again after a restart, and each client or window that starts its own server gets its own budget. Keep only as much in the agent's wallet as you can lose, and let your client ask you before each call.
- **The fee is an estimate.** The limits count 10000 zat, or more if the API says so. A wallet with many small notes can pay a higher fee.
- **An answer can be late.** The tool then says not to pay again and gives a `call_id`. The same request with that `call_id` fetches the answer and never pays. The server also remembers it, so the same request without a `call_id` is not paid twice until its answer was returned, or a restart. After that, the same request is a new call and is paid again.
- **The answer is untrusted text.** It comes back as data, cut at 20000 characters, but the model still reads it.
- **What it refuses.** Another origin than the allowed ones, also after a redirect or a link in an answer; a price above `--max-zat`; a 402 that names one address or amount and another in its payment link; a second request for money, to another address, for a call it already paid. Each refusal comes back as a tool error that ends with "Nothing was paid.", and the wallet is not called. The tests are in [mcp-safety.test.ts](../web/tests/unit/mcp-safety.test.ts) and listed in [SECURITY.md](../SECURITY.md).

It cannot tell that an allowed API has changed its own address. Zatoll makes a new address for every call, so that payments cannot be linked, and a new address is normal. An API you allow can therefore be paid up to your limits, so allow only those you trust. Each payment is written to the server's error output, with the call id and the txid, so you can check what the model did.

import Link from "next/link";
import { CodeBlock, groupDigits } from "@/components/ui";
import { PRICE_LIST_PATH, type PriceList } from "@/features/paywall";
import { CAPS, curlExample, mcpConfig, REFUSAL_TESTS_URL, TESTNET_SETUP_URL } from "./content";
import { PriceTable } from "./PriceTable";
import { priceRows } from "./price-rows";
import { RefusalTable } from "./RefusalTable";
import styles from "./Agents.module.css";

export function Agents({ origin, list }: { origin: string; list: PriceList }) {
  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1>For agents</h1>
        <p className={styles.lead}>
          An AI agent pays a Zatoll API itself. It reads the prices, calls a route, gets a 402 with a price and a fresh
          shielded address, pays from its own wallet and sends the request again with the call id. It needs no account
          and no API key.
        </p>
      </div>

      <section className={styles.section} aria-labelledby="mcp">
        <h2 id="mcp">Connect an agent over MCP</h2>
        <div className={styles.body}>
          <p>
            Add this to the MCP configuration of a client such as Claude Code or Claude Desktop, with your own path to
            the repository. Keep the <code>-s</code>: without it npm prints into the protocol stream.
          </p>
          <CodeBlock code={mcpConfig(origin)} lang="json" title="JSON" copyLabel="Copy MCP config" />
          <p>It gives the agent two tools: one reads the price list and never pays, one calls a paid route and pays.</p>
          <p>
            The agent pays from its own zecd wallet, funded with TAZ on testnet; the testnet steps under{" "}
            <a href={TESTNET_SETUP_URL} className={styles.link}>Try it</a> in the README show how to make one, and{" "}
            <Link href="/setup" className={styles.link}>Run it or pay it</Link> has the short version.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="caps">
        <h2 id="caps">Limits you set</h2>
        <div className={styles.body}>
          <p>A language model decides when to pay, so only the person who starts the server sets these limits.</p>
          <dl className={styles.caps}>
            {CAPS.map(({ flag, text }) => (
              <div key={flag}>
                <dt><code>{flag}</code></dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="refuses">
        <h2 id="refuses">What the agent will not pay</h2>
        <div className={styles.body}>
          <p>
            Each refusal comes back to the model as a tool error with a plain reason that ends with &quot;Nothing was
            paid.&quot;, and the wallet is not called.
          </p>
          <RefusalTable />
          <p>
            One limit: it cannot tell that an allowed API has changed its own address. Zatoll makes a new address for
            every call, so that payments cannot be linked, and a new address is normal. An API you allow can therefore
            be paid up to your limits, so allow only those you trust.
          </p>
          <p className={styles.caption}>
            The tests are in <a href={REFUSAL_TESTS_URL}>mcp-safety.test.ts</a> on GitHub.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="prices">
        <h2 id="prices">What each route costs</h2>
        <div className={styles.body}>
          <PriceTable rows={priceRows(list)} />
          <p className={styles.caption}>
            Read live from <a href={PRICE_LIST_PATH}>{PRICE_LIST_PATH}</a>. Add {groupDigits(list.feeHintZat)} zat of network fee to
            each price.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="curl">
        <h2 id="curl">The same call with curl</h2>
        <div className={styles.body}>
          <CodeBlock code={curlExample(origin, list)} lang="bash" title="Bash" copyLabel="Copy curl example" />
          <p>
            A person can pay the same call by scanning a QR code: <Link href="/try" className={styles.link}>try a paid call</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}

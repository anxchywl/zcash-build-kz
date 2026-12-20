import Link from "next/link";
import { groupDigits, Mono } from "@/components/ui";
import { PRICE_LIST_PATH, type PriceList } from "@/features/paywall";
import { CAPS, curlExample, mcpConfig, TESTNET_SETUP_URL } from "./content";
import { CopyConfig } from "./CopyConfig";
import { PriceTable } from "./PriceTable";
import { priceRows } from "./price-rows";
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
          <div className={styles.code}>
            <Mono value={mcpConfig(origin)} block scroll />
          </div>
          <CopyConfig value={mcpConfig(origin)} />
          <p>It gives the agent two tools: one reads the price list and never pays, one calls a paid route and pays.</p>
          <p>
            The agent pays from its own zecd wallet, funded with TAZ on testnet; <a href={TESTNET_SETUP_URL} className={styles.link}>Testnet setup</a> in
            the README shows how to make one.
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
          <div className={styles.code}>
            <Mono value={curlExample(origin, list)} block scroll copy copyLabel="Copy curl example" />
          </div>
          <p>
            A person can pay the same call by scanning a QR code: <Link href="/try" className={styles.link}>try a paid call</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}

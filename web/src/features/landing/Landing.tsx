import Link from "next/link";
import { Button, CodeBlock } from "@/components/ui";
import { PRICE_LIST_PATH } from "@/features/paywall";
import { Comparison } from "./Comparison";
import { COMPARISON_SOURCE, COST, REPO_URL, ROUTE_CODE, ROUTE_FILE, STEPS } from "./content";
import { Drifters } from "./hero/Drifters";
import { Keeper } from "./hero/Keeper";
import { Proof } from "./Proof";
import { EVIDENCE_URL } from "./proof-count";
import { Trace } from "./Trace";
import styles from "./Landing.module.css";

export function Landing() {
  return (
    <>
      <main className={styles.main}>
        <div className={styles.hero} data-hero>
          <Drifters />
          <div className={styles.intro}>
            <h1>Let AI agents pay for your API, one call at a time</h1>
            <p className={styles.lead}>An HTTP 402 paywall. Agents pay each call in shielded ZEC, with no account, key or card.</p>
            <div className={styles.actions}>
              <span data-pay>
                <Button href="/try">Try a paid call</Button>
              </span>
              <Button href="https://z402.anxchywl.dev/calls/fznxrgnvs5dh" variant="text">See a paid receipt</Button>
            </div>
            <Proof />
          </div>
          <Keeper />
        </div>

        <section className={styles.section} aria-labelledby="wrap">
          <h2 id="wrap">Make a route paid with one wrapper</h2>
          <figure className={styles.code}>
            <CodeBlock code={ROUTE_CODE} lang="ts" title={ROUTE_FILE} copyLabel="Copy the route" />
            <figcaption>
              This is a whole Next.js route. Without a payment it answers 402 with the price; after the payment it runs your function once.
            </figcaption>
          </figure>
        </section>

        <section className={styles.section} aria-labelledby="how">
          <h2 id="how">Four steps, one shielded payment</h2>
          <div>
            <ol className={styles.steps}>
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className={styles.next}>
              To connect your own agent, with prices and limits, read <Link href="/agents">For agents</Link>.
            </p>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="exchange">
          <h2 id="exchange">The real 402 from the live site</h2>
          <div>
            <Trace />
            <p className={styles.caption}>
              A real answer from the live site on December 19, 2026 (UTC), with some fields left out and the address shortened.
              Nobody paid this call: the payment and the retry show what our agent does.
            </p>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="compare">
          <h2 id="compare">Who learns what when an agent pays</h2>
          <div>
            <Comparison />
            <p className={styles.source}>{COMPARISON_SOURCE}</p>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="cost">
          <h2 id="cost">What a call costs</h2>
          <div>
            <dl className={styles.figures}>
              {COST.map(({ figure, label }) => (
                <div key={figure}>
                  <dt>{figure}</dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
            <p className={styles.next}>
              Agents read the price of each route from <a href={PRICE_LIST_PATH}>{PRICE_LIST_PATH}</a>.
            </p>
          </div>
        </section>

        <section className={`${styles.section} ${styles.close}`} aria-labelledby="close">
          <h2 id="close">Try a paid call on testnet</h2>
          <div className={styles.actions}>
            <Button href="/try">Pay for one summary</Button>
            <Button href="/agents" variant="secondary">Connect an agent</Button>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <nav aria-label="Footer">
          <a href={REPO_URL}>Source code</a>
          <a href={`${REPO_URL}#testnet-setup`}>Testnet setup</a>
          <a href={EVIDENCE_URL}>Payment evidence</a>
          <a href={PRICE_LIST_PATH}>Price list</a>
        </nav>
        <p>Zatoll was called z402 while we built it, so the web address keeps that name. The repository is zcash-build-kz.</p>
      </footer>
    </>
  );
}

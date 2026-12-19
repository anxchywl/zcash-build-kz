import Link from "next/link";
import { Button, Mono } from "@/components/ui";
import { PRICE_LIST_PATH } from "@/features/paywall";
import { Comparison } from "./Comparison";
import { COMPARISON_SOURCE, COST, HERO_CODE, ROUTE_CODE, STEPS } from "./content";
import { Drifters } from "./hero/Drifters";
import { Keeper } from "./hero/Keeper";
import { Proof } from "./Proof";
import styles from "./Landing.module.css";

export function Landing() {
  return (
    <main className={styles.main}>
      <div className={styles.hero} data-hero>
        <Drifters />
        <div className={styles.intro}>
          <h1>Let AI agents pay for your API, one call at a time</h1>
          <p className={styles.lead}>
            Zatoll is an HTTP 402 paywall. An agent calls your route, gets a price and pays in shielded ZEC. It needs no
            account, API key or card, and when it pays from a shielded balance, nobody watching the chain learns who paid, whom or how much.
          </p>
          <div className={styles.actions}>
            <span data-pay>
              <Button href="/try">Try a paid call</Button>
            </span>
            <Button href="https://z402.anxchywl.dev/calls/a5tdeap75g2c" variant="text">See a paid receipt</Button>
          </div>
          <Proof />
          <p className={styles.note}>Zatoll was called z402 while we built it, so the address and the repository keep that name.</p>
        </div>
        <Keeper />
        <figure className={styles.code}>
          <Mono value={HERO_CODE} block />
          <figcaption>This makes a Next.js route paid. The handler is your own function. 100000 zat is 0.001 ZEC.</figcaption>
        </figure>
      </div>

      <section className={styles.section} aria-labelledby="how">
        <h2 id="how">How it works</h2>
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

      <section className={styles.section} aria-labelledby="route">
        <h2 id="route">Make your own route paid in 5 lines</h2>
        <div className={styles.code}>
          <Mono value={ROUTE_CODE} block scroll copy copyLabel="Copy code" />
          <p className={styles.caption}>
            The whole file src/app/api/shout/route.ts. This handler only puts the text in capitals, yours does the paid work.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="compare">
        <h2 id="compare">How it compares</h2>
        <div>
          <Comparison />
          <p className={styles.source}>{COMPARISON_SOURCE}</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="cost">
        <h2 id="cost">What a call costs</h2>
        <div className={styles.cost}>
          <p>{COST}</p>
          <p>
            Agents read the price of each route from <a href={PRICE_LIST_PATH}>{PRICE_LIST_PATH}</a>.
          </p>
        </div>
      </section>
    </main>
  );
}

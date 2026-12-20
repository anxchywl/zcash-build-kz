import Link from "next/link";
import { CodeBlock, REPO_URL } from "@/components/ui";
import styles from "./pages.module.css";

const FIXTURE_STEPS = `git clone https://github.com/anxchywl/zcash-build-kz.git
cd zcash-build-kz/web
npm ci
npm run dev`;

const FAUCET = "https://faucet.testnet.valargroup.dev";

// Short versions of README sections 4 and 5. When the README changes, change this too.
export function Setup() {
  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1>Run it or pay it</h1>
        <p className={styles.lead}>Two ways to try Zatoll: run it on your machine with no coins, or pay this site from your own testnet wallet.</p>
      </div>
      <section className={styles.section} aria-labelledby="fixture">
        <h2 id="fixture">Run it with fixture data</h2>
        <p>
          You need Node 22 or later, and no wallet, daemon, key or coins. Chain data comes from files, payments are
          simulated, and the app labels them as such.
        </p>
        <CodeBlock code={FIXTURE_STEPS} lang="bash" title="Bash" copyLabel="Copy the commands" />
      </section>
      <section className={styles.section} aria-labelledby="live">
        <h2 id="live">Pay this site from your own wallet</h2>
        <ol>
          <li>
            Get testnet coins from the <a href={FAUCET}>testnet faucet</a> into a wallet with a shielded balance. A call
            costs 0.001 TAZ plus the network fee.
          </li>
          <li>Open <Link href="/try">Try a paid call</Link> and press &quot;Get a summary&quot;.</li>
          <li>Scan the QR code or paste the payment link into your wallet.</li>
          <li>The page shows the payment when the server sees it, returns the summary and links to the receipt.</li>
        </ol>
        <p>We have paid this site only from our own agent&apos;s wallet, so other wallets are untested.</p>
      </section>
      <section className={styles.section} aria-labelledby="testnet">
        <h2 id="testnet">Run your own testnet server</h2>
        <p>
          This needs Docker, two zecd daemons, test coins and, for real summaries, an Overpay key. The steps are in the
          README under{" "}
          <a href={`${REPO_URL}#try-it`} target="_blank" rel="noopener">
            Try it, on your own machine, on testnet (opens GitHub)
          </a>
          .
        </p>
      </section>
    </main>
  );
}

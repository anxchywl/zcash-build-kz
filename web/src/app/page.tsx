import { getChainClient, type ChainStatus } from "@/lib/zcash";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

async function readStatus(): Promise<{ status: ChainStatus } | { error: string }> {
  try {
    return { status: await getChainClient().status() };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "chain client failed" };
  }
}

export default async function Home() {
  const result = await readStatus();
  return (
    <main className={styles.main}>
      <h1>Project shell</h1>
      <p>Product screens arrive after the spec. This page only shows that the chain interface answers.</p>
      <section className={styles.status} aria-labelledby="chain-heading" data-testid="chain-status">
        <h2 id="chain-heading">Chain</h2>
        {"status" in result ? (
          <dl>
            <dt>Source</dt>
            <dd>{result.status.source === "fixture" ? "Fixture data, not a live chain" : "Live zecd"}</dd>
            <dt>Network</dt>
            <dd>{result.status.network === "test" ? "Testnet" : "Mainnet"}</dd>
            <dt>Tip height</dt>
            <dd>{result.status.tipHeight.toLocaleString("en-US")}</dd>
            <dt>Ready</dt>
            <dd>{result.status.ready ? "Yes" : "No, still syncing"}</dd>
          </dl>
        ) : (
          <p role="alert">Chain unavailable: {result.error}</p>
        )}
      </section>
    </main>
  );
}

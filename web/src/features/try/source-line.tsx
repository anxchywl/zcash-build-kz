import { useEffect, useState } from "react";
import type { ChainStatus } from "@/lib/zcash/types";
import { FixtureBanner, SourceLabel } from "./parts";
import parts from "./parts.module.css";

/** Says where the chain data comes from, so fixture data is never taken for a payment. */
export function SourceLine() {
  const [chain, setChain] = useState<ChainStatus | null>();

  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/health", { cache: "no-store", signal: abort.signal })
      .then((res) => res.json() as Promise<{ chain?: ChainStatus }>)
      .then((body) => setChain(body.chain ?? null))
      .catch(() => {
        if (!abort.signal.aborted) setChain(null);
      });
    return () => abort.abort();
  }, []);

  if (chain === undefined) return <p className={parts.muted}>Checking the chain source</p>;
  if (chain === null) return <p className={parts.warning}>Chain unavailable, payments cannot be seen right now</p>;
  if (chain.source === "fixture") return <FixtureBanner />;
  return (
    <>
      <SourceLabel network={chain.network} />
      {!chain.ready && <p className={parts.warning}>The node is still syncing, payments may show up late</p>}
    </>
  );
}

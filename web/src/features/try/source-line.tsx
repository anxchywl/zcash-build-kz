import { useEffect, useState } from "react";
import type { ChainStatus } from "@/lib/zcash/types";
import { FixtureBanner } from "./parts";
import parts from "./parts.module.css";

const HEALTH_TIMEOUT_MS = 10_000;
const RETRY_MS = 5_000;

/** null until the first health check ends. Asks again until the server names its source. */
export type ChainSource = ChainStatus | "unavailable" | null;

export type Health = { source: ChainSource; modelDown: boolean };

async function readHealth(): Promise<Health> {
  try {
    const res = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    const body = (await res.json()) as { chain?: ChainStatus; modelDown?: boolean };
    return { source: body.chain ?? "unavailable", modelDown: body.modelDown === true };
  } catch {
    return { source: "unavailable", modelDown: false };
  }
}

export function useHealth(): Health {
  const [health, setHealth] = useState<Health>({ source: null, modelDown: false });

  useEffect(() => {
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const next = await readHealth();
      if (left) return;
      setHealth(next);
      if (next.source === "unavailable") timer = setTimeout(check, RETRY_MS);
    };
    void check();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, []);

  return health;
}

/** Warns about fixture data and about a node that is not ready. The header names a live source. */
export function SourceLine({ source }: { source: ChainSource }) {
  if (source === null) return <p className={parts.muted}>Checking the data source</p>;
  if (source === "unavailable") {
    return <p className={parts.warning}>Data source unavailable, the health check did not answer</p>;
  }
  if (source.source === "fixture") return <FixtureBanner />;
  return source.ready ? null : <p className={parts.warning}>The node is still syncing, payments may show up late</p>;
}

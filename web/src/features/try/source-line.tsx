import { useCallback, useEffect, useState } from "react";
import type { ChainStatus } from "@/lib/zcash/types";
import { FixtureBanner } from "./parts";
import parts from "./parts.module.css";

const HEALTH_TIMEOUT_MS = 10_000;
const RETRY_MS = 5_000;
const REREAD_MS = 60_000;

/** null until the first health check ends. Asks again until the server names its source. */
export type ChainSource = ChainStatus | "unavailable" | null;

export type Health = { source: ChainSource; modelDown: boolean };

/** modelDown is undefined when the server did not say. */
async function readHealth(): Promise<Partial<Health> & Pick<Health, "source">> {
  try {
    const res = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
    const body = (await res.json()) as { chain?: ChainStatus; modelDown?: boolean };
    return { source: body.chain ?? "unavailable", modelDown: body.modelDown };
  } catch {
    return { source: "unavailable" };
  }
}

/** Keeps reading while the page is open, so an outage line comes and goes by itself. What a read does not say stays as it was. */
export function useHealth(): Health & { refresh: () => Promise<unknown> } {
  const [health, setHealth] = useState<Health>({ source: null, modelDown: false });

  const refresh = useCallback(async () => {
    const next = await readHealth();
    setHealth((old) => ({
      source: next.source === "unavailable" ? (old.source ?? next.source) : next.source,
      modelDown: next.modelDown ?? old.modelDown,
    }));
    return next;
  }, []);

  useEffect(() => {
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const next = await refresh();
      if (!left) timer = setTimeout(check, next.source === "unavailable" ? RETRY_MS : REREAD_MS);
    };
    void check();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [refresh]);

  return { ...health, refresh };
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

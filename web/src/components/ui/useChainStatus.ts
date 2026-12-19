"use client";

import { useEffect, useState } from "react";
import type { Network, Source } from "@/lib/zcash/types";

export type ChainInfo = { ok: boolean; source: Source; network: Network };

const RETRY_MS = 5_000;

/** Source and network from `GET /api/health`; null while loading and when the chain is unavailable. Asks again until it is ready. */
export function useChainStatus(): ChainInfo | null {
  const [info, setInfo] = useState<ChainInfo | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      let next: ChainInfo | null = null;
      try {
        const res = await fetch("/api/health", { cache: "no-store", signal: controller.signal });
        const body = (await res.json()) as { ok: boolean; chain?: { source: Source; network: Network } };
        if (body.chain) next = { ok: body.ok, source: body.chain.source, network: body.chain.network };
      } catch {
        // no answer: the label stays away and the next check decides
      }
      if (controller.signal.aborted) return;
      setInfo(next);
      if (!next?.ok) timer = setTimeout(check, RETRY_MS);
    };
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return info;
}

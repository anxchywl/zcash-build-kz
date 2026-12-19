"use client";

import { useEffect, useState } from "react";
import type { Network, Source } from "@/lib/zcash/types";

export type ChainInfo = { ok: boolean; source: Source; network: Network };

/** Source and network from `GET /api/health`; null while loading and when the chain is unavailable. */
export function useChainStatus(): ChainInfo | null {
  const [info, setInfo] = useState<ChainInfo | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { cache: "no-store", signal: controller.signal })
      .then((res) => res.json())
      .then((body: { ok: boolean; chain?: { source: Source; network: Network } }) => {
        if (body.chain) setInfo({ ok: body.ok, source: body.chain.source, network: body.chain.network });
      })
      .catch(() => setInfo(null));
    return () => controller.abort();
  }, []);

  return info;
}

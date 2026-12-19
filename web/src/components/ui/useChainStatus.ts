"use client";

import { useEffect, useState } from "react";
import type { Network, Source } from "@/lib/zcash/types";

export type ChainInfo = { ok: boolean; source: Source; network: Network };

const TIMEOUT_MS = 10_000;
const RETRY_MS = 5_000;

/** Source and network from `GET /api/health`; null until the first answer. Asks again until the chain is ready. */
export function useChainStatus(): ChainInfo | "unavailable" | null {
  const [info, setInfo] = useState<ChainInfo | "unavailable" | null>(null);

  useEffect(() => {
    let left = false;
    let controller: AbortController;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      let next: ChainInfo | null = null;
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const res = await fetch("/api/health", { cache: "no-store", signal: controller.signal });
        const body = (await res.json()) as { ok: boolean; chain?: { source: Source; network: Network } };
        if (body.chain) next = { ok: body.ok, source: body.chain.source, network: body.chain.network };
      } catch {
        // no answer counts as unavailable, the next check decides again
      }
      clearTimeout(timer);
      if (left) return;
      setInfo(next ?? "unavailable");
      if (!next?.ok) timer = setTimeout(check, RETRY_MS);
    };
    void check();
    return () => {
      left = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return info;
}

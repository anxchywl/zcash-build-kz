"use client";

import { useEffect, useState } from "react";
import type { ApiError } from "@/features/paywall";

const POLL_MS = 3_000;
const TIMEOUT_MS = 15_000;

export type Panel<T> = { data: T | null; error: string | null };

export async function readReason(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as Partial<ApiError> | null;
  if (!body?.error) return `The server answered with status ${res.status}.`;
  return [body.error, body.hint].filter(Boolean).join(". ");
}

function describe(err: unknown): string {
  if (err instanceof SyntaxError) return "The server sent an unreadable answer.";
  // fetch reports network failures as TypeError and timeouts as DOMException
  if (err instanceof TypeError || err instanceof DOMException || !(err instanceof Error)) {
    return "The server did not answer.";
  }
  return err.message;
}

/** Reads a JSON route every 3 s while the tab is visible. A failed read keeps the last data. */
export function usePolled<T>(url: string, onUnauthorized: () => void): Panel<T> & { retry: () => void } {
  const [panel, setPanel] = useState<Panel<T>>({ data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;

    async function load() {
      const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(TIMEOUT_MS)]);
      try {
        const res = await fetch(url, { cache: "no-store", signal });
        if (stop.signal.aborted) return;
        if (res.status === 401) return onUnauthorized();
        if (!res.ok) throw new Error(await readReason(res));
        const data = (await res.json()) as T;
        if (!stop.signal.aborted) setPanel({ data, error: null });
      } catch (err) {
        if (stop.signal.aborted) return;
        setPanel((last) => ({ data: last.data, error: describe(err) }));
      }
    }

    async function tick() {
      clearTimeout(timer);
      if (busy || document.hidden) return;
      busy = true;
      await load();
      busy = false;
      if (!stop.signal.aborted) timer = setTimeout(tick, POLL_MS);
    }

    void tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [url, onUnauthorized, attempt]);

  return { ...panel, retry: () => setAttempt((n) => n + 1) };
}

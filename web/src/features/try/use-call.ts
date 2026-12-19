import { useCallback, useEffect, useRef, useState } from "react";
import type { CallPublic } from "@/features/payments";
import type { PaidResponse } from "@/features/paywall";
import { fetchCall, postSummarize, type Problem } from "./api";
import { readCall, saveCall, takeFresh, type SavedCall } from "./storage";

const POLL_MS = 2_000;
// An expired call can still be paid late, so it is checked, only less often.
const EXPIRED_POLL_MS = 10_000;
// zecd answers "still syncing" for a moment when a block lands, so one or two 503s are not worth an alarm.
const CHAIN_DOWN_AFTER = 3;

/** "unknown": the status route has no such call, "chain": the node is down, "unreachable": no proper answer. */
export type PollFailure = "unknown" | "chain" | "unreachable";

function isPaid({ payment, amountZat, minConfirmations }: CallPublic): boolean {
  if (payment.paidZat < amountZat) return false;
  return payment.status === "confirmed" || (payment.status === "seen" && minConfirmations === 0);
}

/** Zatoshi still missing when the call is underpaid, else 0. */
export function missingZat({ payment, amountZat }: CallPublic): number {
  return payment.status === "underpaid" ? Math.max(0, amountZat - payment.paidZat) : 0;
}

/** One call from its payment request to its result. Mount it with key={callId}. */
export function useCall(callId: string) {
  // undefined until storage is read, null when this tab never had the text of the call
  const [saved, setSaved] = useState<SavedCall | null>();
  const [fresh, setFresh] = useState(false);
  const [call, setCall] = useState<CallPublic | null>(null);
  const [paid, setPaid] = useState<PaidResponse | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [pollFailed, setPollFailed] = useState<PollFailure | null>(null);
  const [checkedUnpaid, setCheckedUnpaid] = useState(false);
  const busy = useRef(false);
  const polled = useRef(false);
  const syncingPolls = useRef(0);
  const syncingClaims = useRef(0);
  const claimedFor = useRef<CallPublic | null>(null);

  useEffect(() => {
    if (takeFresh(callId)) setFresh(true);
    setSaved(readCall(callId));
  }, [callId]);

  const network = saved?.terms.network ?? (call?.network === "main" ? "zcash-mainnet" : "zcash-testnet");
  const claim = useCallback(
    async (text: string, automatic = false) => {
      if (busy.current) return;
      busy.current = true;
      setClaiming(true);
      setProblem(null);
      setCheckedUnpaid(false);
      const result = await postSummarize(text, { id: callId, network });
      if (result.kind === "paid") setPaid(result.paid);
      if (result.kind === "problem" && result.problem.status === 503) {
        syncingClaims.current++;
        if (!automatic || syncingClaims.current >= CHAIN_DOWN_AFTER) setProblem(result.problem);
      } else {
        syncingClaims.current = 0;
        if (result.kind === "problem") setProblem(result.problem);
      }
      if (result.kind === "terms") {
        const next = { text: text.trim(), terms: result.terms };
        saveCall(callId, next);
        setSaved(next);
        setFresh(true);
        setCheckedUnpaid(result.terms.extra.status === "requested");
      }
      busy.current = false;
      setClaiming(false);
    },
    [callId, network],
  );

  const loaded = saved !== undefined;
  const hasTerms = Boolean(saved);
  const stopped = paid !== null || claiming || (problem !== null && problem.status !== 410);
  useEffect(() => {
    if (stopped || !loaded) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      polled.current = true;
      const next = await fetchCall(callId, abort.signal);
      if (abort.signal.aborted) return;
      // this tab holds terms the paywall issued, so only the paid route may say that the call does not exist
      if (next === 404 && !hasTerms) return setProblem({ status: 404 });
      syncingPolls.current = next === 503 ? syncingPolls.current + 1 : 0;
      if (typeof next !== "number") {
        setPollFailed(null);
        setCall(next);
      } else if (next !== 503) setPollFailed(next === 404 ? "unknown" : "unreachable");
      else if (syncingPolls.current >= CHAIN_DOWN_AFTER) setPollFailed("chain");
      const expired = typeof next !== "number" && next.payment.status === "expired";
      timer = setTimeout(poll, expired ? EXPIRED_POLL_MS : POLL_MS);
    };
    timer = setTimeout(poll, polled.current ? POLL_MS : 0);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [callId, stopped, loaded, hasTerms]);

  // Saved terms can ask for too much if a payment arrived while the page was closed.
  const current = fresh || call !== null;
  // Only the server writes payment URIs. When the amount due changed since the saved one, ask for a new one.
  const outdated = Boolean(saved && call && saved.terms.extra.missingZat !== missingZat(call) && !isPaid(call));

  useEffect(() => {
    // one attempt per poll answer, so a 402 after a paid status waits for the next poll
    if (stopped || !saved || !call || claimedFor.current === call || (!isPaid(call) && !outdated)) return;
    claimedFor.current = call;
    void claim(saved.text, true);
  }, [stopped, saved, call, outdated, claim]);

  return { current, outdated, saved, call, paid, problem, claiming, pollFailed, checkedUnpaid, claim };
}

export type CallState = ReturnType<typeof useCall>;

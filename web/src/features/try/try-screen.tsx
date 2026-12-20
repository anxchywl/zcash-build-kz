"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ActiveCall } from "./active-call";
import { postSummarize, type Problem } from "./api";
import { REPO_URL } from "@/components/ui";
import { DEMO_ROUTES, messageFor, MODEL_DOWN } from "./messages";
import { NoCoins } from "./no-coins";
import { ErrorNote, PanelSkeleton } from "./parts";
import { SourceLine, useHealth, type ChainSource } from "./source-line";
import parts from "./parts.module.css";
import { markFresh, saveCall } from "./storage";
import { EXAMPLE_TEXT } from "./text";
import { TextStep } from "./text-step";
import styles from "./try.module.css";

/** A call without its source label could pass fixture data off as a real payment, so it waits for one. */
function Steps({ source, modelDown, refresh }: ReturnType<typeof useHealth>) {
  const callId = useSearchParams().get("call");
  const [text, setText] = useState(EXAMPLE_TEXT);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const busy = useRef(false);
  const lastCall = useRef(callId);

  // the call just left may have shown that the model is down, or works again
  useEffect(() => {
    if (lastCall.current && !callId) void refresh();
    lastCall.current = callId;
  }, [callId, refresh]);

  const liveTestnet = source !== null && source !== "unavailable" && source.source === "zecd" && source.network === "test";

  const send = useCallback(async (value: string) => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setProblem(null);
    const startedAt = window.location.href;
    const result = await postSummarize(value);
    if (result.kind === "problem") setProblem(result.problem);
    if (result.kind === "terms") {
      const id = result.terms.extra.callId;
      saveCall(id, { text: value.trim(), terms: result.terms });
      markFresh(id);
      // pushState keeps the step instant on a slow network; Next syncs useSearchParams with it
      if (window.location.href === startedAt) window.history.pushState(null, "", `/try?call=${id}`);
    }
    busy.current = false;
    setPending(false);
  }, []);

  const startNew = useCallback(() => {
    setProblem(null);
    window.history.pushState(null, "", "/try");
  }, []);

  if (callId && source === null) return <PanelSkeleton label="Loading the call" />;
  if (callId) {
    return (
      <ActiveCall
        key={callId}
        callId={callId}
        modelDown={modelDown}
        text={text}
        onText={setText}
        onNew={startNew}
        request={{ pending, problem, send }}
      />
    );
  }
  return (
    <div className={styles.grid}>
      <div className={styles.column}>
        <TextStep text={text} onText={setText} pending={pending} submitLabel="Get a summary" onSubmit={send}>
          {problem && <ErrorNote {...messageFor(problem)} />}
          {modelDown && <p className={parts.muted}>{MODEL_DOWN}</p>}
        </TextStep>
      </div>
      <section className={styles.panel} aria-labelledby="next-heading">
        <h2 id="next-heading">What happens next</h2>
        {pending ? (
          <PanelSkeleton label="Getting a payment request" />
        ) : (
          <>
            <ol className={styles.steps}>
              <li>The server answers 402 with a price and a fresh shielded address.</li>
              <li>You scan the QR code with a shielded Zcash wallet.</li>
              <li>The payment is seen on chain and the summary appears.</li>
            </ol>
            {liveTestnet && <NoCoins />}
          </>
        )}
      </section>
    </div>
  );
}

/** Testnet coins are TAZ. Until the server names its network, the text names no coin. */
function coinName(source: ChainSource): string {
  if (source === null || source === "unavailable") return "with a shielded Zcash payment";
  return source.network === "main" ? "in shielded ZEC" : "in shielded TAZ, testnet coins with no value,";
}

export function TryScreen() {
  const health = useHealth();
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <SourceLine source={health.source} />
        <h1>Pay for one summary</h1>
        <p>Paste a text, pay for it {coinName(health.source)} from your phone, and read the summary here. No account, no card.</p>
        <p className={parts.muted}>
          {DEMO_ROUTES}{" "}
          <a className={styles.inlineLink} href={`${REPO_URL}#use-it-in-your-own-api`} target="_blank" rel="noopener">
            Use it in your own API (opens GitHub)
          </a>
        </p>
      </header>
      <Suspense fallback={<PanelSkeleton label="Loading the page" />}>
        <Steps {...health} />
      </Suspense>
    </main>
  );
}

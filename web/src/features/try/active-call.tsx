import Link from "next/link";
import { useEffect, useState } from "react";
import type { Problem } from "./api";
import { DIFFERS_PAID, messageFor, PURGED } from "./messages";
import { Button, ErrorNote, PanelSkeleton } from "./parts";
import { PaymentPanel } from "./payment-panel";
import { ResultPanel } from "./result-panel";
import { checkText, EXAMPLE_TEXT } from "./text";
import { TextStep } from "./text-step";
import { useCall } from "./use-call";
import parts from "./parts.module.css";
import styles from "./try.module.css";

type ActiveCallProps = {
  callId: string;
  modelDown: boolean;
  text: string;
  onText: (text: string) => void;
  onNew: () => void;
  request: { pending: boolean; problem: Problem | null; send: (text: string) => void };
};

export function ActiveCall({ callId, modelDown, text, onText, onNew, request }: ActiveCallProps) {
  const state = useCall(callId);
  const { saved, call, paid, problem, claiming, claim } = state;
  const [renewAsked, setRenewAsked] = useState(false);
  const savedText = saved?.text;
  useEffect(() => {
    if (savedText !== undefined) onText(savedText);
  }, [savedText, onText]);
  // the example on screen is not the text of a call that was opened from a link
  const foreign = saved === null && call !== null && call.payment.status !== "expired";
  useEffect(() => {
    if (foreign && text === EXAMPLE_TEXT) onText("");
    // only when the call appears: the payer may paste the example back
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [foreign, onText]);
  const hasTerms = saved?.terms !== undefined;
  useEffect(() => {
    // on a phone the panel sits below the text, so the QR would start out of sight
    if (!hasTerms || window.matchMedia("(min-width: 1120px)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("payment-heading")?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [hasTerms, callId]);

  if (saved === undefined) return <PanelSkeleton label="Loading the call" />;

  const purged = problem?.status === 410 && call?.servedAt;
  const expired = !paid && !purged && (problem?.status === 410 || call?.payment.status === "expired");
  const shown = problem?.status === 410 ? null : problem;
  const received = (call?.payment.paidZat ?? 0) > 0;
  const unknown = shown?.status === 404 && !saved;
  const renew = () => {
    setRenewAsked(true);
    if (!checkText(text)) request.send(text);
  };
  const restore = () => {
    if (!saved) return;
    onText(saved.text);
    void claim(saved.text);
  };

  return (
    <div className={styles.grid}>
      <div className={styles.column}>
        <TextStep
          text={saved?.text ?? text}
          onText={onText}
          locked={saved !== null || paid !== null}
          pending={claiming}
          showMissing={renewAsked}
          submitLabel={received ? "Get the summary" : "Continue this call"}
          onSubmit={saved === null && !paid && !unknown && !expired ? (t) => void claim(t) : undefined}
        >
          {saved === null && !paid && !unknown && !expired && (
            <p>
              This tab does not have the text of this call.{" "}
              {received
                ? "Paste the exact text you paid for to get its summary."
                : "Paste the exact text it was issued for to see its payment code."}
            </p>
          )}
        </TextStep>
        {claiming && !state.outdated && <PanelSkeleton label="Getting the summary" />}
        {purged && (
          <ErrorNote {...PURGED}>
            <Link className={parts.secondary} href={`/calls/${callId}`}>
              Open the receipt
            </Link>
          </ErrorNote>
        )}
        {expired && !saved && (
          <ErrorNote {...messageFor({ status: 410 })}>
            <Button pending={request.pending} onClick={renew}>
              Get a new request
            </Button>
          </ErrorNote>
        )}
        {shown && (
          <ErrorNote {...(shown.status === 409 && received ? DIFFERS_PAID : messageFor(shown))}>
            {saved && shown.status === 409 && <Button onClick={restore}>Restore the original text</Button>}
            {saved && shown.status !== 409 && shown.status !== 404 && (
              <Button onClick={() => void claim(saved.text)}>Try again</Button>
            )}
            {shown.status === 404 && <Button onClick={onNew}>Start a new call</Button>}
          </ErrorNote>
        )}
        {request.problem && <ErrorNote {...messageFor(request.problem)} />}
        {paid && <ResultPanel paid={paid} onNew={onNew} />}
        {!paid && !claiming && shown?.status !== 404 && (
          <Button variant="text" onClick={onNew}>
            Start over with another text
          </Button>
        )}
      </div>
      {saved && !purged && shown?.status !== 404 && (
        <PaymentPanel
          state={state}
          modelDown={modelDown}
          terms={saved.terms}
          onCheck={() => void claim(saved.text)}
          onRenew={() => request.send(saved.text)}
          renewing={request.pending}
        />
      )}
    </div>
  );
}

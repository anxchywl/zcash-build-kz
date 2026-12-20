import { Timeline } from "@/components/ui";
import { formatElapsed } from "@/components/ui/format";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CallPublic } from "@/features/payments";
import type { PaymentRequirements } from "@/features/paywall";
import { formatZec } from "@/lib/zcash/zatoshi";
import { KEEP_MEMO, messageFor, MODEL_DOWN, WALLET_SERVER } from "./messages";
import { Amount, Button, ErrorNote, Mono, PanelSkeleton } from "./parts";
import { NoCoins } from "./no-coins";
import { Qr } from "./qr";
import { WalletLink } from "./wallet-link";
import { missingZat as missingFrom, type CallState, type PollFailure } from "./use-call";
import parts from "./parts.module.css";
import styles from "./try.module.css";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

const FAILURES: Record<PollFailure, { title: string; next: string }> = {
  unknown: {
    title: "The server has no status for this call.",
    next: "After you pay, press Check payment now to get the summary.",
  },
  chain: { title: "The Zcash node is unavailable.", next: "Your payment is not lost. Still trying." },
  unreachable: { title: "Cannot check the payment right now.", next: "Still trying." },
};

function waitingText(call: CallPublic | null, minConfirmations: number): string {
  if (call?.payment.status === "confirmed") return "Payment confirmed.";
  if (call?.payment.status !== "seen") return "Waiting for your payment. This page checks every 2 seconds.";
  if (minConfirmations === 0) return "The summary comes next.";
  return `Waiting for ${minConfirmations} ${minConfirmations === 1 ? "confirmation, about 75 seconds" : "confirmations, about 75 seconds each"}.`;
}

/** True once the computer's clock passes the moment. */
function usePassed(unixSeconds: number): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    setPassed(false);
    const timer = setTimeout(() => setPassed(true), Math.max(0, unixSeconds * 1000 - Date.now()));
    return () => clearTimeout(timer);
  }, [unixSeconds]);
  return passed;
}

type PaymentPanelProps = {
  state: CallState;
  modelDown: boolean;
  terms: PaymentRequirements;
  onCheck: () => void;
  onRenew: () => void;
  renewing: boolean;
};

export function PaymentPanel({ state, modelDown, terms, onCheck, onRenew, renewing }: PaymentPanelProps) {
  const { current, outdated, paid, problem, claiming, pollFailed, checkedUnpaid } = state;
  const call = paid?.call ?? state.call;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const { extra } = terms;
  const network = terms.network === "zcash-mainnet" ? "main" : "test";
  const unit = network === "main" ? "ZEC" : "TAZ";
  const priceZat = Number(terms.maxAmountRequired);
  const known = problem?.status === 410 ? "expired" : (call?.payment.status ?? extra.status);
  // the server decides when a call expires; without its answer the code must not outlive its time
  const passed = usePassed(extra.expiresAt);
  const status = known === "requested" && pollFailed && passed ? "expired" : known;
  const missingZat = call ? missingFrom(call) : extra.missingZat;
  const asking = claiming && !outdated;
  // during a claim and after a failed one the money may already be there, so nothing here may ask for it again
  const payable = current && !paid && !problem && !asking && (status === "requested" || status === "underpaid");
  const expired = messageFor({ status: 410 });
  const arrived = current && !paid && (status === "seen" || status === "confirmed");
  const seenAt = call?.payment.seenAt ?? null;

  function progress(): string | false {
    if (asking) return "Asking the server for the summary.";
    if (checkedUnpaid && status === "requested") return "No payment seen yet. It can take a few seconds after you send it.";
    return !problem && waitingText(call, extra.minConfirmations);
  }

  return (
    <>
      <section className={styles.panel} aria-labelledby="payment-heading">
        <h2 id="payment-heading" ref={heading} tabIndex={-1}>
          {paid ? "Paid" : payable ? "Pay for this summary" : "Payment"}
        </h2>
        <div>
          <p className={styles.price}>
            <Amount zat={missingZat || priceZat} network={network} />{" "}
            <span className={network === "main" ? styles.realMoney : parts.muted}>
              {network === "main" ? "mainnet, real ZEC" : "testnet, no real value"}
            </span>
          </p>
          {payable && (
            <p className={parts.muted}>
              Your wallet adds a network fee of about {formatZec(extra.feeHintZat)} {unit}.
            </p>
          )}
          {payable && (
            <p>
              Pay by <time dateTime={new Date(extra.expiresAt * 1000).toISOString()}>{clock.format(extra.expiresAt * 1000)}</time> your time.
            </p>
          )}
        </div>

        {paid && call && seenAt !== null && (
          <p>
            Payment seen {formatElapsed(seenAt - call.createdAt)} after the request, at{" "}
            <time dateTime={new Date(seenAt * 1000).toISOString()}>{clock.format(seenAt * 1000)}</time> your time.{" "}
            <Link href={paid.receiptUrl}>Receipt {call.id}</Link>
          </p>
        )}

        {current && missingZat > 0 && (
          <ErrorNote
            title={`The payment is ${missingZat} zatoshi short.`}
            help={`Send ${formatZec(missingZat)} ${unit} more to the same address.`}
          />
        )}
        {!paid && status === "expired" && (
          <ErrorNote {...expired}>
            <Button pending={renewing} onClick={onRenew}>
              Get a new request
            </Button>
          </ErrorNote>
        )}

        {payable && outdated && !problem && <p role="status">Getting a new payment code for the amount still due.</p>}
        {payable && modelDown && <p className={parts.muted}>{MODEL_DOWN}</p>}
        {((payable && !outdated) || arrived) && (
          <div className={styles.pay}>
            {payable && <WalletLink uri={extra.uri} />}
            <Qr value={extra.uri} label={`QR code to pay ${formatZec(missingZat || priceZat)} ${unit}`} used={arrived} />
          </div>
        )}
        {payable && !outdated && (
          <>
            <Mono key={extra.uri} value={extra.uri} copyLabel="Copy payment link" />
            <p>{KEEP_MEMO}</p>
            {network === "test" && <p className={parts.muted}>{WALLET_SERVER}</p>}
            <p className={parts.muted}>
              Pay from a shielded balance. A payment straight from a transparent address works, but makes its sender and
              amount public.
            </p>
            {network === "test" && extra.source !== "fixture" && <NoCoins />}
          </>
        )}

        {!current && !paid && !problem && !pollFailed && <PanelSkeleton label="Checking the status of this call" />}
        {!current && !paid && !problem && pollFailed && (
          <ErrorNote
            title={FAILURES[pollFailed].title}
            help="The payment code stays hidden so you do not pay twice. Try again to ask the paid API itself."
          >
            <Button pending={claiming} onClick={onCheck}>
              Try again
            </Button>
          </ErrorNote>
        )}

        {current && !paid && status !== "expired" && (
          <>
            <p role="status">{progress()}</p>
            {pollFailed && (
              <p role="alert">
                {FAILURES[pollFailed].title} {FAILURES[pollFailed].next}
              </p>
            )}
            {pollFailed && !problem && (
              <Button variant="secondary" pending={claiming} onClick={onCheck}>
                Check payment now
              </Button>
            )}
          </>
        )}
      </section>
      {(current || paid) && (
        <div className={styles.timeline}>
          <Timeline
            createdAt={call?.createdAt ?? 0}
            seenAt={seenAt}
            confirmedAt={call?.payment.confirmedAt ?? null}
            servedAt={call?.servedAt ?? null}
            status={status}
            minConfirmations={extra.minConfirmations}
            live={call !== null && !paid && !problem && status !== "expired" && status !== "underpaid"}
          />
        </div>
      )}
    </>
  );
}

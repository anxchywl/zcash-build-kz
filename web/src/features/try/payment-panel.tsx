import { ExternalLink } from "lucide-react";
import { useEffect, useRef } from "react";
import type { CallPublic } from "@/features/payments";
import type { PaymentRequirements } from "@/features/paywall";
import { formatZec } from "@/lib/zcash/zatoshi";
import { messageFor } from "./messages";
import { Amount, Button, ErrorNote, Mono } from "./parts";
import { Qr } from "./qr";
import { Timeline } from "./timeline";
import type { CallState } from "./use-call";
import parts from "./parts.module.css";
import styles from "./try.module.css";

/** After an underpayment the code asks only for the rest, so nobody pays the full price twice. */
function uriFor(uri: string, missingZat: number): string {
  return missingZat > 0 ? uri.replace(/([?&]amount=)[^&]*/, `$1${formatZec(missingZat)}`) : uri;
}

function waitingText(call: CallPublic | null, minConfirmations: number): string {
  if (call?.payment.status === "confirmed") return "Payment confirmed.";
  if (call?.payment.status !== "seen") return "Waiting for your payment. This page checks every 2 seconds.";
  if (minConfirmations === 0) return "Payment seen.";
  return `Payment seen. Waiting for ${minConfirmations} ${minConfirmations === 1 ? "confirmation" : "confirmations"}, about 75 seconds each.`;
}

type PaymentPanelProps = {
  state: CallState;
  terms: PaymentRequirements;
  onCheck: () => void;
  onRenew: () => void;
  renewing: boolean;
};

export function PaymentPanel({ state, terms, onCheck, onRenew, renewing }: PaymentPanelProps) {
  const { paid, problem, claiming, pollFailed, checkedUnpaid } = state;
  const call = paid?.call ?? state.call;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const { extra } = terms;
  const network = terms.network === "zcash-mainnet" ? "main" : "test";
  const unit = network === "main" ? "ZEC" : "TAZ";
  const priceZat = Number(terms.maxAmountRequired);
  const status = problem?.status === 410 ? "expired" : (call?.payment.status ?? extra.status);
  const missingZat =
    status === "underpaid" ? (call ? Math.max(0, call.amountZat - call.payment.paidZat) : extra.missingZat) : 0;
  const payable = !paid && (status === "requested" || status === "underpaid");
  const uri = uriFor(extra.uri, missingZat);
  const expired = messageFor({ status: 410 });

  return (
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
      </div>

      {missingZat > 0 && (
        <ErrorNote
          title={`The payment is ${missingZat} zatoshi short.`}
          help={`Send ${formatZec(missingZat)} ${unit} more to the same address. The code below asks for exactly that.`}
        />
      )}
      {!paid && status === "expired" && (
        <ErrorNote {...expired}>
          <Button pending={renewing} onClick={onRenew}>
            Get a new request
          </Button>
        </ErrorNote>
      )}

      {payable && (
        <>
          <Qr value={uri} label={`QR code to pay ${formatZec(missingZat || priceZat)} ${unit}`} />
          <a className={parts.primary} href={uri}>
            Open in wallet
            <ExternalLink size={16} strokeWidth={1.5} aria-hidden />
          </a>
          <Mono key={uri} value={uri} copyLabel="Copy payment link" />
          <p className={parts.muted}>
            Pay from a shielded balance. A payment straight from a transparent address works, but makes its sender and
            amount public.
          </p>
        </>
      )}

      <Timeline
        createdAt={call?.createdAt ?? 0}
        seenAt={call?.payment.seenAt ?? null}
        confirmedAt={call?.payment.confirmedAt ?? null}
        servedAt={call?.servedAt ?? null}
        status={status}
        height={call?.payment.height ?? null}
      />

      {!paid && status !== "expired" && (
        <>
          <p role="status">{claiming ? "Asking the server for the summary." : !problem && waitingText(call, extra.minConfirmations)}</p>
          {checkedUnpaid && <p role="status">No payment seen yet. It can take a few seconds after you send it.</p>}
          {pollFailed && <p role="alert">Cannot check the payment right now. Still trying.</p>}
          {!problem && (
            <Button variant="secondary" pending={claiming} onClick={onCheck}>
              Check payment now
            </Button>
          )}
        </>
      )}
    </section>
  );
}

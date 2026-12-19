import { PAYMENT_HEADER, type PaymentRequirements } from "@/features/paywall";
import { ChainRpcError, ChainUnavailableError, type Network } from "@/lib/zcash";
import { explain, InputSchema, parsePaid, requestKey, RETRY_ADVICE, SIMULATED } from "./pay-schema";
import { payingFetch, paymentHeader, readCapped } from "./paying-fetch";
import { CALL_FEE_ZAT, NotSentError, type SpendClient, type ZecdWallet } from "./spend";

export type PayLimits = { origins: string[]; maxZat: number; sessionZat: number };
export type PayToolOptions = PayLimits & {
  network: Network;
  /** null simulates every payment. */
  wallet: Pick<ZecdWallet, "send" | "waitForNotes"> | null;
  /** The operator's record of every payment, written before the money moves. */
  log: (line: string) => void;
  fetch?: typeof fetch;
  pollMs?: number;
  /** How long to wait for the answer to a paid request. */
  timeoutMs?: number;
  /** How long to wait for the price, and for the rest of an answer that has started. */
  replyMs?: number;
};
export type ToolContext = { signal: AbortSignal; progress: (message: string) => void };
export type ToolResult = { content: [{ type: "text"; text: string }]; isError: boolean };

const MAX_OUTPUT_CHARS = 20_000;
const MAX_ERROR_CHARS = 500;
const NEVER_PAYS: SpendClient = { send: async () => Promise.reject(new NotSentError("a retry never pays")) };

type Paid = ReturnType<typeof parsePaid>;
type Payment = { callId: string; txid: string | null; priceZat: number; feeZat: number };

const nothingSent = (err: unknown) => err instanceof ChainRpcError || err instanceof ChainUnavailableError;

/** The pay_and_fetch tool. One instance holds the budget and the open payments of one session. */
export function createPayTool(opts: PayToolOptions) {
  const { origins, maxZat, sessionZat, network, wallet, log, pollMs, timeoutMs = 120_000, replyMs = 30_000 } = opts;
  const mode = wallet ? (network === "main" ? "mainnet, real money" : "testnet") : SIMULATED;
  const running = new Set<string>();
  /** Payments that were sent, or may have been, and whose answer did not reach the client. */
  const unanswered = new Map<string, Payment>();
  let spentZat = 0;

  function result(isError: boolean, fields: object): ToolResult {
    const text = JSON.stringify({ mode, ...fields, session_left_zat: sessionZat - spentZat }, null, 2);
    return { content: [{ type: "text", text: wallet ? text : text.replace(/[0-9a-f]{64,}/gi, "(id removed)") }], isError };
  }
  const refuse = (reason: string, more: object = {}) => result(true, { error: `${reason}. Nothing was paid.`, ...more });
  const retryFailed = (reason: string, callId: string, more: object = {}) =>
    result(true, { error: `${reason}. This retry did not pay. Do not pay again.`, call_id: callId, ...more });
  const tell = ({ progress }: ToolContext, message: string) => progress(wallet ? message : `${SIMULATED}: ${message}`);
  const paymentFields = (p: Payment) =>
    ({ call_id: p.callId, txid: wallet ? p.txid : null, price_zat: p.priceZat, expected_fee_zat: p.feeZat });

  function spendFor(key: string, limitZat: number, challenge: () => PaymentRequirements, ctx: ToolContext): SpendClient {
    return {
      async send(req) {
        const { signal } = ctx;
        const { callId, feeHintZat } = challenge().extra;
        // the API names the fee, so a low number must not get past the limits
        const payment: Payment = { callId, txid: null, priceZat: req.amountZat, feeZat: Math.max(feeHintZat, CALL_FEE_ZAT) };
        const costZat = payment.priceZat + payment.feeZat;
        if (costZat > limitZat) throw new NotSentError(`the call costs ${costZat} zat with the fee, over the limit of ${limitZat} zat`);
        if (costZat > sessionZat - spentZat) {
          throw new NotSentError(`the call costs ${costZat} zat and the session has ${sessionZat - spentZat} zat left`);
        }
        spentZat += costZat;
        try {
          const cancelled = new Promise<never>((_, reject) => {
            signal.addEventListener("abort", () => reject(new NotSentError("the request was cancelled")));
          });
          await Promise.race([wallet?.waitForNotes(costZat), cancelled]);
          if (signal.aborted) throw new NotSentError("the request was cancelled");
          unanswered.set(key, payment);
          log(`paying call ${callId}: ${payment.priceZat} zat plus about ${payment.feeZat} zat fee`);
          tell(ctx, `paying ${payment.priceZat} zat for call ${callId}`);
          payment.txid = wallet ? (await wallet.send({ ...req, signal })).txid : "simulated";
          log(`paid call ${callId}: ${wallet ? `txid ${payment.txid}` : "no wallet was called"}`);
          tell(ctx, "paid, waiting for the answer");
          return { txid: payment.txid };
        } catch (err) {
          const safe = nothingSent(err) || !unanswered.has(key);
          if (safe) {
            spentZat -= costZat;
            unanswered.delete(key);
          }
          log(`call ${callId}: ${safe ? "nothing was paid" : "the payment may have gone out, no txid is known"}`);
          throw err;
        }
      },
    };
  }

  /** Never pays when callId is given: the request then carries the payment header. */
  async function request(url: URL, body: object, key: string, limitZat: number, callId: string | undefined, ctx: ToolContext) {
    const slow = new AbortController();
    let timer = setTimeout(() => slow.abort(), callId ? timeoutMs : replyMs);
    let challenge: PaymentRequirements | undefined;
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (callId) headers[PAYMENT_HEADER] = paymentHeader(callId, network);
    const init: RequestInit = {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      // a redirect could carry the body and the call id to a place the operator did not allow
      redirect: "manual",
      signal: AbortSignal.any([ctx.signal, slow.signal]),
    };
    const spend = callId ? NEVER_PAYS : spendFor(key, limitZat, () => challenge as PaymentRequirements, ctx);
    try {
      const res = await payingFetch(url, init, {
        spend, maxZat: limitZat, network, pollMs, timeoutMs, fetch: opts.fetch,
        onEvent(event) {
          if (event.type !== "challenge") return;
          challenge = event.challenge;
          clearTimeout(timer);
        },
      });
      clearTimeout(timer);
      timer = setTimeout(() => slow.abort(), replyMs);
      return { status: res.status, text: await readCapped(res) };
    } finally {
      clearTimeout(timer);
    }
  }

  function answered(url: URL, paid: Paid, text: string, callId: string | undefined, payment: Payment | undefined): ToolResult {
    const output = paid?.output ?? text;
    const id = callId ?? payment?.callId;
    const proven = id !== undefined && paid?.call.id === id;
    const own = wallet ? "paid" : SIMULATED;
    const before = wallet ? "this call was paid before" : "the earlier one was simulated too";
    const earlier = `no new payment, ${proven ? before : "and this answer does not prove that the call was ever paid"}`;
    return result(false, {
      payment: callId ? earlier : payment ? own : "none, the API did not ask for one",
      ...(id && { call_id: id }),
      ...(proven && { price_zat: paid?.call.amountZat }),
      ...(payment && paymentFields(payment)),
      ...(proven && { receipt_url: `${url.origin}/calls/${id}` }),
      api_output: output.slice(0, MAX_OUTPUT_CHARS),
      ...(output.length > MAX_OUTPUT_CHARS && { api_output_cut_at: MAX_OUTPUT_CHARS }),
    });
  }

  function noAnswer(payment: Payment, status: number | null): ToolResult {
    const what = payment.txid ? "The payment was sent" : "The payment may have been sent";
    return result(true, {
      error: `${what}, but there is no answer${status ? ` (the API said ${status})` : " yet"}. Do not pay again.`,
      next: `Wait a minute, then call pay_and_fetch with the same url and body and call_id "${payment.callId}". That never pays.`,
      ...paymentFields(payment),
    });
  }

  async function call(args: unknown, ctx: ToolContext): Promise<ToolResult> {
    const parsed = InputSchema.safeParse(args);
    if (!parsed.success) return refuse(`Invalid input: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`.trim()).join("; ")}`);
    const { body, max_zat, call_id } = parsed.data;
    const url = new URL(parsed.data.url);
    url.hash = "";
    // the origin of a blob: url is that of the address inside it
    if (!/^https?:$/.test(url.protocol) || !origins.includes(url.origin) || url.username || url.password) {
      return refuse(`This url is not allowed. The operator allows ${origins.join(", ")}`);
    }

    const key = requestKey(url, body);
    if (running.has(key)) {
      return result(true, { error: "The same request is still running. Wait a minute and send it again, it will not be paid twice." });
    }
    const owner = [...unanswered].find(([, payment]) => payment.callId === call_id);
    if (call_id && owner && owner[0] !== key) return retryFailed(RETRY_ADVICE[409], call_id);
    // a client that timed out never saw the call id, so the same request again must not pay again
    const callId = call_id ?? unanswered.get(key)?.callId;
    running.add(key);
    try {
      const { status, text } = await request(url, body, key, Math.min(maxZat, max_zat ?? maxZat), callId, ctx);
      const open = unanswered.get(key);
      const payment = callId && open?.callId !== callId ? undefined : open;
      if (status === 200) {
        const paid = parsePaid(text);
        // kept after a cancelled request, which gets no response, and after a retry that proves nothing
        if (payment && !ctx.signal.aborted && (!callId || paid?.call.id === callId)) unanswered.delete(key);
        return answered(url, paid, text, callId, payment);
      }
      if (payment && !callId) return noAnswer(payment, status);
      const redirected = status >= 300 && status < 400;
      const said = redirected ? "The API answered with a redirect, which is not followed" : `The API answered ${status}`;
      // a 402 body holds an address, which no one should pay by hand from here
      const more = status === 402 ? {} : { api_error: text.slice(0, MAX_ERROR_CHARS) };
      return callId ? retryFailed(RETRY_ADVICE[status] ?? said, callId, more) : refuse(said, more);
    } catch (err) {
      const payment = unanswered.get(key);
      if (payment && !wallet) {
        unanswered.delete(key);
        return refuse("The API did not accept the simulated payment, so it is a live one or it is down");
      }
      if (payment) return noAnswer(payment, null);
      if (callId) return retryFailed(`${explain(err)}. Call again later with the same call_id`, callId);
      return refuse(explain(err));
    } finally {
      running.delete(key);
    }
  }

  return { call };
}
export type PayTool = ReturnType<typeof createPayTool>;

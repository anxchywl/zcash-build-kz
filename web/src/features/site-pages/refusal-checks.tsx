"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import type { Probe, ProbeSetup } from "./refusal-probes";
import styles from "./refusals.module.css";

type Network = keyof Probe["headers"];
type Answer = { status: number; error: string; hint?: string; sent?: string } | { failed: string };

async function serverNetwork(priceListPath: string): Promise<Network> {
  const res = await fetch(priceListPath, { cache: "no-store" });
  if (!res.ok) throw new Error(`the price list answered ${res.status}`);
  const list = (await res.json()) as { network?: unknown };
  if (list.network !== "zcash-testnet" && list.network !== "zcash-mainnet") throw new Error("the price list names no network");
  return list.network;
}

async function send(setup: ProbeSetup, probe: Probe): Promise<Answer> {
  const own = await serverNetwork(setup.priceListPath);
  const network: Network = probe.send === "own" ? own : own === "zcash-testnet" ? "zcash-mainnet" : "zcash-testnet";
  const res = await fetch("/api/summarize", {
    method: "POST",
    headers: { "content-type": "application/json", [setup.headerName]: probe.headers[network] },
    body: JSON.stringify({ text: setup.text }),
  });
  const body = (await res.json().catch(() => null)) as { error?: unknown; hint?: unknown } | null;
  return {
    status: res.status,
    error: typeof body?.error === "string" ? body.error : "The answer had no error text",
    hint: typeof body?.hint === "string" ? body.hint : undefined,
    sent: probe.send === "other" ? `It runs on ${own}.` : undefined,
  };
}

function describe(answer: Answer | undefined): string {
  if (answer === undefined) return "Not sent yet.";
  if ("failed" in answer) return `The request failed before the server answered: ${answer.failed}.`;
  return `HTTP ${answer.status}: ${answer.error}.${answer.hint ? ` ${answer.hint}` : ""}${answer.sent ? ` ${answer.sent}` : ""}`;
}

/** Each button sends one real request to this server. None of them creates a call or pays. */
export function RefusalChecks({ setup }: { setup: ProbeSetup }) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [pending, setPending] = useState<string | null>(null);

  async function run(probe: Probe) {
    setPending(probe.id);
    const answer = await send(setup, probe).catch((err: unknown) => ({
      failed: err instanceof Error ? err.message : "the request did not complete",
    }));
    setAnswers((prev) => ({ ...prev, [probe.id]: answer }));
    setPending(null);
  }

  return (
    <ul className={styles.list}>
      {setup.probes.map((probe) => (
        <li key={probe.id} className={styles.item} data-probe={probe.id}>
          <p>{probe.expect}</p>
          <div>
            <Button variant="secondary" onClick={() => run(probe)} pending={pending === probe.id} pendingLabel="Sending">
              {probe.label}
            </Button>
          </div>
          <p className={styles.answer} role="status">{describe(answers[probe.id])}</p>
        </li>
      ))}
    </ul>
  );
}

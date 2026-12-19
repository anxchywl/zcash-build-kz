"use client";

import { useCallback, useState } from "react";
import type { CallsList, Stats } from "@/features/paywall";
import { CALLS_LIMIT, CallsTable } from "./calls-table";
import { topupRate } from "./format";
import { Button, ErrorNote, FixtureBanner, SourceLabel } from "./parts";
import { SignIn } from "./sign-in";
import { StatsRow } from "./stats-row";
import { usePolled } from "./use-polled";
import styles from "./dashboard.module.css";

export function Dashboard() {
  const [signedOut, setSignedOut] = useState(false);
  // a new key remounts the panels, so nothing loaded before a sign-out stays on screen
  const [session, setSession] = useState(0);
  const onUnauthorized = useCallback(() => setSignedOut(true), []);

  return (
    <main className={styles.page}>
      {signedOut ? (
        <SignIn
          onSignedIn={() => {
            setSession(0);
            setSignedOut(false);
          }}
        />
      ) : (
        <Panels
          key={session}
          stillOpen={session > 0}
          onUnauthorized={onUnauthorized}
          onSignedOut={() => setSession((n) => n + 1)}
        />
      )}
    </main>
  );
}

type PanelsProps = { stillOpen: boolean; onUnauthorized: () => void; onSignedOut: () => void };

function Panels({ stillOpen, onUnauthorized, onSignedOut }: PanelsProps) {
  const stats = usePolled<Stats>("/api/stats", onUnauthorized);
  const calls = usePolled<CallsList>(`/api/calls?limit=${CALLS_LIMIT}`, onUnauthorized);
  const [signOut, setSignOut] = useState<"idle" | "pending" | "failed">("idle");
  // stats carries the source: until it answers once, rows wait, so fixture calls never show without a label
  const sourcePending = !stats.data && !stats.error;
  const fixture = stats.data?.source === "fixture" || stats.data?.overpaySource === "fixture";

  async function endSession() {
    setSignOut("pending");
    const ok = await fetch("/api/operator/session", { method: "DELETE" }).then(
      (res) => res.ok,
      () => false,
    );
    if (ok) onSignedOut();
    else setSignOut("failed");
  }

  return (
    <>
      <header className={styles.header}>
        <h1>Dashboard</h1>
        {stats.data?.source === "zecd" && <SourceLabel network={stats.data.network} />}
        <Button variant="text" pending={signOut === "pending"} onClick={endSession}>
          Sign out
        </Button>
      </header>
      {fixture && <FixtureBanner />}
      {signOut === "failed" && (
        <ErrorNote title="You are still signed in." hint="The server did not end the session. Sign out again." />
      )}
      {stillOpen && stats.data && (
        <p role="status" className={styles.muted}>
          This server has no operator token, so the dashboard stays open.
        </p>
      )}
      <StatsRow {...stats} />
      <CallsTable
        {...calls}
        data={sourcePending ? null : calls.data}
        sourceUnknown={!stats.data}
        rate={topupRate(stats.data?.lastTopup)}
      />
    </>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { Button as ButtonLink } from "@/components/ui";
import { Button, Field } from "./parts";
import { readReason } from "./use-polled";
import styles from "./dashboard.module.css";

async function requestSession(token: string): Promise<string | null> {
  try {
    const res = await fetch("/api/operator/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (res.ok) return null;
    if (res.status === 401) return "This token does not match";
    if (res.status === 429) return "Too many tries, wait a minute";
    return await readReason(res);
  } catch {
    return "The server did not answer. Check the connection and sign in again.";
  }
}

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (!token.trim()) return setError("Enter the operator token");
    setPending(true);
    setError(null);
    const failure = await requestSession(token.trim());
    setPending(false);
    if (failure) setError(failure);
    else onSignedIn();
  }

  return (
    <form method="post" className={styles.signIn} onSubmit={submit} noValidate>
      <h1>Sign in to the dashboard</h1>
      <p>
        Once signed in, the dashboard shows the paid calls, the earnings and the payments of this server. It is for the
        operator who runs it, so it asks for the operator token.
      </p>
      <Field
        id="operator-token"
        label="Operator token"
        type="password"
        autoComplete="current-password"
        value={token}
        error={error}
        onChange={(event) => setToken(event.target.value)}
      />
      <Button type="submit" pending={pending}>
        {pending ? "Signing in" : "Sign in"}
      </Button>
      <p>
        Not the operator?{" "}
        <ButtonLink href="/try" variant="text">
          Try a paid call
        </ButtonLink>
      </p>
    </form>
  );
}

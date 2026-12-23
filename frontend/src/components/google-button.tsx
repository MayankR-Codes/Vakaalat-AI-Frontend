"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "./ui/button";

const messages = new Map([
  ["cancelled", "Google sign-in was cancelled."],
  ["failed", "Google sign-in failed. Please try again."],
  ["expired", "Google sign-in expired. Please start again."],
  [
    "backend_missing",
    "Google sign-in is not available on the deployed backend yet.",
  ],
  [
    "configuration",
    "Google sign-in configuration does not match this website. Contact the administrator.",
  ],
  ["rate_limited", "Too many attempts. Please wait a minute and retry."],
  [
    "unavailable",
    "Couldn't start Google sign-in. Please try again or use your password.",
  ],
  [
    "existing",
    "This email already has an account. Sign in with your password, then select Link Google in Account.",
  ],
  [
    "mismatch",
    "Choose a Google account with your Vakalat email that isn’t linked to another account.",
  ],
]);

export function GoogleButton({
  mode,
  next,
  disabled,
}: {
  mode: "register" | "login" | "link";
  next: string;
  disabled: boolean;
}) {
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(messages.get(params.get("google") || ""));
  const action =
    "/api/auth/google/start?" + new URLSearchParams({ mode, next });
  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch(action, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(100000),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || messages.get("failed"));
        return;
      }
      if (
        typeof data.url !== "string" ||
        new URL(data.url).origin !== "https://accounts.google.com"
      ) {
        setError(messages.get("failed"));
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError(
        "Couldn’t connect to Google. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form action={action} method="post" onSubmit={start} aria-busy={busy}>
      <Button
        type="submit"
        variant="outline"
        size={mode === "link" ? "sm" : "default"}
        className={mode === "link" ? undefined : "google-button"}
        disabled={disabled || busy}
        aria-describedby={error ? "google-status" : undefined}
      >
        <Image src="/google-g.png" alt="" width={20} height={20} unoptimized />
        {busy
          ? "Opening Google…"
          : mode === "link"
            ? "Link Google"
            : "Continue with Google"}
      </Button>
      {busy && (
        <p className="auth-hint" role="status">
          Connecting to Google. The server may take a moment to respond.
        </p>
      )}
      {error && (
        <p className="auth-error" role="status" id="google-status">
          {error}
        </p>
      )}
    </form>
  );
}

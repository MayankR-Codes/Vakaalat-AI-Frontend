"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";

const messages = new Map([
  ["cancelled", "Google sign-in was cancelled."],
  ["failed", "Google sign-in failed. Please try again."],
  ["expired", "Google sign-in expired. Please start again."],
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
  async function start() {
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch(
        "/api/auth/google/start?" + new URLSearchParams({ mode, next }),
        {
          method: "POST",
          redirect: "error",
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || messages.get("failed"));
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
    <>
      <Button
        variant="outline"
        size={mode === "link" ? "sm" : "default"}
        className={mode === "link" ? undefined : "google-button"}
        disabled={disabled || busy}
        onClick={start}
        aria-describedby={error ? "google-status" : undefined}
      >
        <Image src="/google-g.png" alt="" width={20} height={20} unoptimized />
        {busy
          ? "Opening Google…"
          : mode === "link"
            ? "Link Google"
            : "Continue with Google"}
      </Button>
      {error && (
        <p className="auth-error" role="status" id="google-status">
          {error}
        </p>
      )}
    </>
  );
}

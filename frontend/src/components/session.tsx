"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import { api, ApiError } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { Button } from "./ui/button";
import { LockKeyhole } from "lucide-react";

type Session = {
  profile?: Profile;
  error?: string;
  refresh: () => Promise<void>;
  prefill: (to: string, value: string) => void;
  draft: (to: string) => string;
};
const State = createContext<Session | null>(null);
export const useSession = () => useContext(State)!;
export function SessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState<string>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const id = useRef(0);
  const refresh = useCallback(async () => {
    const active = ++id.current;
    try {
      const next = await api("auth/session");
      if (active === id.current) {
        setProfile(next);
        setError(undefined);
      }
    } catch (e) {
      if (active === id.current) setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const init = setTimeout(refresh, 0);
    function reset() {
      window.location.replace("/");
    }
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("vakalat-signout")
        : null;
    if (channel) channel.onmessage = reset;
    function restore(e: PageTransitionEvent) {
      if (e.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      clearTimeout(init);
      channel?.close();
      window.removeEventListener("pageshow", restore);
    };
  }, [refresh]);
  const value = useMemo(
    () => ({
      profile,
      refresh,
      error,
      prefill: (to: string, s: string) =>
        setDrafts((prev) => ({ ...prev, [to]: s })),
      draft: (to: string) => drafts[to] || "",
    }),
    [profile, refresh, error, drafts],
  );
  return (
    <MotionConfig reducedMotion="user">
      <State.Provider value={value}>{children}</State.Provider>
    </MotionConfig>
  );
}
export function Skeleton() {
  return (
    <div role="status" className="skeleton">
      <span className="sr-only">Loading workspace</span>
      <i />
      <i />
      <i />
    </div>
  );
}
export function Gate({
  children,
  account = false,
  signedOutMessage,
}: {
  children: ReactNode;
  account?: boolean;
  signedOutMessage?: string;
}) {
  const { profile, error, refresh, draft } = useSession();
  const url = usePathname();
  if (error)
    return (
      <div className="notice">
        {error}{" "}
        <Button size="sm" onClick={refresh}>
          Retry
        </Button>
      </div>
    );
  if (!profile) return <Skeleton />;
  const signed = !!profile.user;
  if (signed && (account || profile.access)) return children;
  return (
    <section
      className={
        "paper flow gate" +
        (!signed && signedOutMessage ? " centered-gate" : "")
      }
    >
      <LockKeyhole className="teal" size={26} />
      <h2>{signed ? "Tutor access required" : "Sign in to continue"}</h2>
      <p>
        {(!signed && signedOutMessage) ||
          profile.notice ||
          (account
            ? "View your profile and study access."
            : "Law Tutor, quizzes and IRAC feedback require an account with study access.")}
      </p>
      {draft(url) && (
        <blockquote>
          Your draft
          <br />
          {draft(url)}
        </blockquote>
      )}
      <div className="row">
        {signed ? (
          <Button asChild>
            <Link href="/app/account">Check access</Link>
          </Button>
        ) : (
          <>
            <Button asChild>
              <Link href={"/login?next=" + url}>Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={"/register?next=" + url}>Create account</Link>
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
export function useTask() {
  const [error, setError] = useState<ApiError>();
  const [busy, setBusy] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  function cancel() {
    active.current?.abort();
    active.current = null;
    setBusy("");
  }
  async function run<T>(
    label: string,
    operation: (signal: AbortSignal) => Promise<T>,
    success: (result: T) => void,
  ) {
    if (active.current) return;
    const ctrl = new AbortController();
    active.current = ctrl;
    setError(undefined);
    setBusy(label);
    try {
      const result = await operation(ctrl.signal);
      if (!ctrl.signal.aborted) success(result);
    } catch (e) {
      if (!ctrl.signal.aborted)
        setError(
          e instanceof ApiError ? e : new ApiError((e as Error).message),
        );
    } finally {
      if (active.current === ctrl) {
        active.current = null;
        setBusy("");
      }
    }
  }
  return { run, error, busy, cancel, setError };
}
export function Status({
  task,
  cancelable = false,
  auth = false,
}: {
  task: ReturnType<typeof useTask>;
  cancelable?: boolean;
  auth?: boolean;
}) {
  const { error, busy, cancel } = task;
  const path = usePathname();
  return (
    <>
      {busy && (
        <div className="progress row" role="status">
          <i />
          {busy}…
          {cancelable && (
            <Button variant="link" size="sm" onClick={cancel}>
              Cancel
            </Button>
          )}
        </div>
      )}
      {error && (
        <div id="request-error" role="alert" className="notice">
          {error.message}{" "}
          {!auth && error.status === 401 && (
            <Link href={"/login?next=" + path}>Sign in</Link>
          )}
          {!auth && [402, 403].includes(error.status) && (
            <Link href="/app/account">Review your access</Link>
          )}
        </div>
      )}
    </>
  );
}

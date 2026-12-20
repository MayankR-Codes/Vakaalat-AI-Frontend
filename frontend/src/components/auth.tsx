"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/api";
import { useSession, Status, useTask } from "./session";
import { Button } from "./ui/button";
export function Auth({ register, next }: { register: boolean; next: string }) {
  const [visible, show] = useState(false);
  const router = useRouter();
  const { refresh } = useSession();
  const task = useTask();
  const label = register ? "Create account" : "Sign in";
  return (
    <main className="auth-wrap" id="main">
      <form
        method="post"
        className="paper flow"
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          task.run(
            register ? "Creating account" : "Signing in",
            async (signal) => {
              await api(
                register ? "auth/register" : "auth/login",
                data,
                signal,
              );
              await refresh();
            },
            () => router.replace(next),
          );
        }}
      >
        <h1>{register ? "Create your account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Keep track of quiz attempts. Study tools require separate access."
            : "Sign in to your Vakalat AI workspace."}
        </p>
        {register && (
          <label>
            Full name
            <input
              autoComplete="name"
              name="full_name"
              required
              minLength={2}
              maxLength={100}
            />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            required
            type="email"
            maxLength={254}
            autoComplete="email"
          />
        </label>
        <div className="password-field">
          <label htmlFor="password">Password</label>
          <div className="pw">
            <input
              id="password"
              name="password"
              required
              type={visible ? "text" : "password"}
              autoComplete={register ? "new-password" : "current-password"}
              minLength={register ? 6 : 1}
              maxLength={128}
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          {register && <small>Use 6–128 characters.</small>}
        </div>
        <Status task={task} auth />
        <Button type="submit" className="w-full" disabled={!!task.busy}>
          {label} <ArrowRight />
        </Button>
        <p className="center">
          {register ? "Already registered?" : "New to Vakalat?"}{" "}
          <Link
            className="inline-link"
            href={(register ? "/login" : "/register") + "?next=" + next}
          >
            {register ? "Sign in" : "Create account"}
          </Link>
        </p>
      </form>
    </main>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { api, type ApiError } from "@/lib/api";
import { Brand } from "./navigation";
import { useSession, useTask } from "./session";
import { Button } from "./ui/button";

type Field = "full_name" | "email" | "password";
type Errors = Partial<Record<Field, string>>;
const passwordRule = "Use 6–128 characters.";

function validate(form: HTMLFormElement, register: boolean) {
  const input = (key: Field) =>
    form.elements.namedItem(key) as HTMLInputElement;
  const errors: Errors = {};
  if (register && Array.from(input("full_name").value.trim()).length < 2)
    errors.full_name = "Enter at least 2 characters.";
  if (!input("email").validity.valid)
    errors.email = "Enter a valid email address.";
  const password = input("password").value;
  if (!password)
    errors.password = register ? passwordRule : "Enter your password.";
  else if (register && Array.from(password).length < 6)
    errors.password = passwordRule;
  return errors;
}

function fieldErrorsFor(error: ApiError): Errors {
  if (error.status === 409) return { email: error.message };
  if (error.status === 401) return { password: error.message };
  const errors: Errors = {};
  // api() formats each FastAPI validation message as "field — message".
  if (error.status === 422) {
    if (error.message.includes("full_name — "))
      errors.full_name = "Enter a name with 2–100 characters.";
    if (error.message.includes("email — "))
      errors.email = "Enter a valid email address.";
    if (error.message.includes("password — ")) errors.password = passwordRule;
  }
  return errors;
}

function FieldInput({
  name,
  label,
  autoComplete,
  defaultValue,
  hint,
  error,
}: {
  name: Field;
  label: string;
  autoComplete: string;
  defaultValue?: string;
  hint?: string;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  const password = name === "password";
  const type =
    password && !visible ? "password" : name === "email" ? "email" : "text";
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <div className={password ? "pw" : undefined}>
        <input
          id={name}
          name={name}
          type={type}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          maxLength={password ? 128 : name === "email" ? 254 : 100}
          required
          aria-invalid={!!error}
          aria-describedby={error || hint ? name + "-note" : undefined}
        />
        {password && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-controls={name}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
      {(error || hint) && (
        <small
          className={error ? "auth-error" : "auth-hint"}
          id={name + "-note"}
          role={error ? "alert" : undefined}
        >
          {error || hint}
        </small>
      )}
    </div>
  );
}

export function Auth({ register, next }: { register: boolean; next: string }) {
  const router = useRouter();
  const { refresh, draft, prefill } = useSession();
  const formRef = useRef<HTMLFormElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const leaving = useRef<Animation | null>(null);
  const path = register ? "/register" : "/login";
  const otherPath = register ? "/login" : "/register";
  const destination = otherPath + "?next=" + next;
  // Pass only the email and measured card height between the two routes in memory.
  const [email] = useState(() => draft(path));
  useLayoutEffect(() => {
    const previous = Number(draft(path + ":height"));
    const card = cardRef.current;
    if (!previous || !card) return;
    prefill(path, "");
    prefill(path + ":height", "");
    const field = register ? "full_name" : email ? "password" : "email";
    formRef.current
      ?.querySelector<HTMLInputElement>("[name=" + field + "]")
      ?.focus({ preventScroll: true });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timing = { duration: 180, easing: "ease-out" };
    card.animate(
      [{ height: previous + "px" }, { height: card.offsetHeight + "px" }],
      timing,
    );
    card.firstElementChild?.animate(
      [
        { opacity: 0.16, transform: `translateX(${register ? 12 : -12}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ],
      timing,
    );
    const name = card.querySelector<HTMLElement>(".auth-name");
    name?.animate(
      [
        { height: "0", marginBottom: "-14px" },
        { height: name.offsetHeight + "px", marginBottom: "0" },
      ],
      timing,
    );
  }, [draft, email, path, prefill, register]);

  useLayoutEffect(
    () => () => {
      leaving.current?.cancel();
      leaving.current = null;
    },
    [],
  );

  async function switchMode() {
    const card = cardRef.current;
    const content = card?.firstElementChild;
    if (!card || !content || leaving.current) return;
    const input = formRef.current?.elements.namedItem("email");
    if (input instanceof HTMLInputElement) prefill(otherPath, input.value);
    prefill(otherPath + ":height", String(card.offsetHeight));
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timing = {
        duration: 70,
        easing: "ease-out",
        fill: "forwards" as const,
      };
      const name = card.querySelector<HTMLElement>(".auth-name");
      name?.animate(
        [{ clipPath: "inset(-8px)" }, { clipPath: "inset(0 0 100%)" }],
        timing,
      );
      leaving.current = content.animate(
        [{ opacity: 0.16, transform: `translateX(${register ? 10 : -10}px)` }],
        timing,
      );
      await leaving.current.finished.catch(() => {});
      if (!leaving.current) return;
    }
    router.push(destination, { scroll: false });
  }
  const task = useTask();
  const [errors, setErrors] = useState<Errors>({});
  const [googleUnavailable, setGoogleUnavailable] = useState(false);
  const label = register ? "Create account" : "Sign in";
  const busy = !!task.busy;
  const fieldErrors = task.error ? fieldErrorsFor(task.error) : errors;
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand label="Vakalat AI" />
      </header>
      <main className="auth-wrap" id="main">
        <div className="paper auth-card" ref={cardRef}>
          <div>
            <h1>{register ? "Create your account" : "Welcome back"}</h1>
            <Button
              variant="outline"
              className="google-button"
              disabled={busy}
              aria-describedby={googleUnavailable ? "google-status" : undefined}
              onClick={() => {
                task.setError(undefined);
                setGoogleUnavailable(true);
              }}
            >
              <Image
                src="/google-g.png"
                alt=""
                width={20}
                height={20}
                unoptimized
              />
              Continue with Google
            </Button>
            {googleUnavailable && (
              <p className="auth-error" role="status" id="google-status">
                Google sign-in isn’t available yet. Please use email and
                password.
              </p>
            )}
            <div className="auth-divider">or</div>
            <form
              ref={formRef}
              method="post"
              noValidate
              aria-busy={busy}
              onChange={(e) => {
                if (task.error) task.setError(undefined);
                if (googleUnavailable) setGoogleUnavailable(false);
                if (Object.keys(errors).length)
                  setErrors(validate(e.currentTarget, register));
              }}
              onSubmit={(e) => {
                e.preventDefault();
                if (busy) return;
                setGoogleUnavailable(false);
                task.setError(undefined);
                const form = e.currentTarget;
                const issues = validate(form, register);
                setErrors(issues);
                const first = Object.keys(issues)[0];
                if (first) {
                  (form.elements.namedItem(first) as HTMLInputElement).focus();
                  return;
                }
                const fields = new FormData(form);
                const data = {
                  email: String(fields.get("email")).trim(),
                  password: fields.get("password"),
                  ...(register
                    ? { full_name: String(fields.get("full_name")).trim() }
                    : {}),
                };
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
              {register && (
                <div className="auth-name">
                  <FieldInput
                    name="full_name"
                    label="Full name"
                    autoComplete="name"
                    error={fieldErrors.full_name}
                  />
                </div>
              )}
              <FieldInput
                name="email"
                label="Email"
                autoComplete="username"
                defaultValue={email}
                error={fieldErrors.email}
              />
              <FieldInput
                name="password"
                label="Password"
                autoComplete={register ? "new-password" : "current-password"}
                hint={register ? passwordRule : undefined}
                error={fieldErrors.password}
              />
              {task.error && !Object.keys(fieldErrors).length && (
                <p className="auth-error" role="alert">
                  {task.error.message}
                </p>
              )}
              <Button type="submit" disabled={busy} aria-live="polite">
                {busy ? (
                  <>
                    <LoaderCircle className="animate-spin" />
                    {task.busy}…
                  </>
                ) : (
                  label
                )}
              </Button>
            </form>
            <p className="auth-alternative">
              {register ? "Already have an account?" : "New to Vakalat?"}{" "}
              <Link
                href={destination}
                prefetch
                onNavigate={(event) => {
                  event.preventDefault();
                  void switchMode();
                }}
              >
                {register ? "Sign in" : "Create account"}
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

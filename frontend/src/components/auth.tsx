"use client";

import { GoogleButton } from "./google-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { passwordRules, passwordError } from "@/lib/password";
import { Check, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { api, type ApiError } from "@/lib/api";
import { Brand } from "./navigation";
import { useSession, useTask } from "./session";
import { Button } from "./ui/button";

type Stage = "recover" | "details" | "code" | "password" | "login";
type Field = "code" | "confirm_password" | "full_name" | "email" | "password";
type Errors = Partial<Record<Field, string>>;

function validate(form: HTMLFormElement, stage: Stage) {
  const input = (key: Field) =>
    form.elements.namedItem(key) as HTMLInputElement;
  const errors: Errors = {};
  if (
    stage === "details" &&
    Array.from(input("full_name").value.trim()).length < 2
  )
    errors.full_name = "Enter at least 2 characters.";
  if (
    (stage === "details" || stage === "recover" || stage === "login") &&
    !input("email").validity.valid
  )
    errors.email = "Enter a valid email address.";
  if (stage === "code" && !/^\d{6}$/.test(input("code").value))
    errors.code = "Enter the six-digit code.";
  if (stage === "login" && !input("password").value)
    errors.password = "Enter your password.";
  if (stage === "password") {
    const password = input("password").value;
    const issue = passwordError(password);
    if (issue) errors.password = issue;
    if (
      !input("confirm_password").value ||
      input("confirm_password").value !== password
    )
      errors.confirm_password = "Passwords do not match.";
  }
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
    if (error.message.includes("password — "))
      errors.password = "Check your password.";
  }
  return errors;
}

function FieldInput({
  name,
  label,
  autoComplete,
  defaultValue,
  forgot,
  error,
}: {
  name: Field;
  label: string;
  autoComplete: string;
  defaultValue?: string;
  forgot?: () => void;
  error?: string;
}) {
  const showRules = name === "password" && autoComplete === "new-password";
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const password = name === "password" || name === "confirm_password";
  const type =
    password && !visible ? "password" : name === "email" ? "email" : "text";
  return (
    <div className="auth-field">
      <div className="auth-label">
        <label htmlFor={name}>{label}</label>
        {forgot && (
          <button type="button" className="auth-link" onClick={forgot}>
            Forgot password?
          </button>
        )}
      </div>
      <div className={password ? "pw" : undefined}>
        <input
          id={name}
          name={name}
          type={type}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          inputMode={name === "code" ? "numeric" : undefined}
          maxLength={
            name === "code" ? 6 : password ? 128 : name === "email" ? 254 : 100
          }
          required
          aria-invalid={!!error}
          onChange={showRules ? (e) => setValue(e.target.value) : undefined}
          aria-describedby={
            [error && name + "-note", showRules && "password-rules"]
              .filter(Boolean)
              .join(" ") || undefined
          }
        />
        {password && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
            aria-controls={name}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
      {error && (
        <small
          className={error ? "auth-error" : "auth-hint"}
          id={name + "-note"}
          role={error ? "alert" : undefined}
        >
          {error}
        </small>
      )}
      {showRules && (
        <ul id="password-rules" aria-label="Password requirements">
          {passwordRules.map((rule) => {
            const met = rule.test(value);
            return (
              <li key={rule.label} className={met ? "met" : undefined}>
                <span aria-hidden="true">
                  {met ? <Check size={14} strokeWidth={3} /> : "�"}
                </span>
                <span className="sr-only">{met ? "Met" : "Required"} � </span>
                {rule.label}
              </li>
            );
          })}
        </ul>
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
  const [stage, setStage] = useState<Stage>(register ? "details" : "login");
  const [details, setDetails] = useState({ email, full_name: "" });
  const resetting = !register && stage !== "login";
  const [changed, setChanged] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  useLayoutEffect(() => {
    if (stage === "recover" || stage === "code" || stage === "password")
      formRef.current?.querySelector("input")?.focus();
  }, [stage]);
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
    prefill(
      otherPath,
      input instanceof HTMLInputElement ? input.value : details.email,
    );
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
  function changeStage(to: Stage) {
    task.cancel();
    task.setError(undefined);
    setErrors({});
    setChanged(false);
    const address = formRef.current?.elements.namedItem("email");
    if (address instanceof HTMLInputElement)
      setDetails({ ...details, email: address.value.trim() });
    setStage(to);
  }
  const label = {
    recover: "Send reset code",
    details: "Send code",
    code: "Verify email",
    password: resetting ? "Reset password" : "Create account",
    login: "Sign in",
  }[stage];
  const entering = stage === "details" || stage === "login";
  function sendCode(profile: typeof details) {
    task.run(
      "Sending code",
      (signal) =>
        api(
          resetting ? "auth/send-reset-code" : "auth/send-code",
          { email: profile.email },
          signal,
        ),
      () => {
        setDetails(profile);
        setStage("code");
        setWait(60);
        setErrors({});
        formRef.current?.reset();
        formRef.current?.querySelector("input")?.focus();
      },
    );
  }
  const busy = !!task.busy;
  const fieldErrors =
    task.error && entering ? fieldErrorsFor(task.error) : errors;
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand label="Vakalat AI" />
      </header>
      <main className="auth-wrap" id="main">
        <aside className="auth-library">
          <p>
            Read the law.
            <br />
            <em>See the source.</em>
          </p>
        </aside>
        <div className="paper auth-card" ref={cardRef}>
          <div>
            <h1>
              {
                {
                  recover: "Forgot your password?",
                  details: "Create your account",
                  login: "Welcome back",
                  code: "Check your email",
                  password: resetting
                    ? "Set a new password"
                    : "Create your password",
                }[stage]
              }
            </h1>
            {changed && (
              <p className="reset-success" role="status">
                Password updated. Sign in with your new password.
              </p>
            )}
            {stage === "recover" ? (
              <p className="signup-address">
                Enter your account email to receive a six-digit reset code.
              </p>
            ) : entering ? (
              <>
                <GoogleButton
                  mode={register ? "register" : "login"}
                  next={next}
                  disabled={busy}
                />
                <div className="auth-divider">or</div>
              </>
            ) : (
              <div className="signup-address" role="status">
                {stage === "code"
                  ? "We sent a six-digit code to "
                  : "Email verified for "}
                <strong>{details.email}</strong>
                <Button
                  variant="link"
                  size="sm"
                  disabled={busy}
                  onClick={() => changeStage(resetting ? "recover" : "details")}
                >
                  Change email
                </Button>
              </div>
            )}
            <form
              key={stage}
              ref={formRef}
              method="post"
              noValidate
              aria-busy={busy}
              onChange={(e) => {
                if (task.error) task.setError(undefined);
                if (Object.keys(errors).length)
                  setErrors(validate(e.currentTarget, stage));
              }}
              onSubmit={(e) => {
                e.preventDefault();
                if (busy) return;
                task.setError(undefined);
                const form = e.currentTarget;
                const issues = validate(form, stage);
                setErrors(issues);
                const first = Object.keys(issues)[0];
                if (first) {
                  (form.elements.namedItem(first) as HTMLInputElement).focus();
                  return;
                }
                const fields = new FormData(form);
                if (stage === "details" || stage === "recover")
                  return sendCode({
                    email: String(fields.get("email")).trim(),
                    full_name: String(fields.get("full_name") ?? "").trim(),
                  });
                if (stage === "code")
                  return task.run(
                    "Checking code",
                    (signal) =>
                      api(
                        resetting ? "auth/check-reset-code" : "auth/check-code",
                        { email: details.email, code: fields.get("code") },
                        signal,
                      ),
                    () => setStage("password"),
                  );
                if (resetting)
                  return task.run(
                    "Resetting password",
                    (signal) =>
                      api(
                        "auth/reset-password",
                        {
                          email: details.email,
                          password: fields.get("password"),
                          confirm_password: fields.get("confirm_password"),
                        },
                        signal,
                      ),
                    () => {
                      setStage("login");
                      setChanged(true);
                      setWait(0);
                    },
                  );
                const data = {
                  ...(register
                    ? {
                        ...details,
                        confirm_password: fields.get("confirm_password"),
                      }
                    : { email: String(fields.get("email")).trim() }),
                  password: fields.get("password"),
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
              {stage === "details" && (
                <div className="auth-name">
                  <FieldInput
                    name="full_name"
                    defaultValue={details.full_name}
                    label="Full name"
                    autoComplete="name"
                    error={fieldErrors.full_name}
                  />
                </div>
              )}
              {(entering || stage === "recover") && (
                <FieldInput
                  name="email"
                  label="Email"
                  autoComplete="username"
                  defaultValue={details.email}
                  error={fieldErrors.email}
                />
              )}
              {stage === "code" && (
                <>
                  <FieldInput
                    name="code"
                    label="Verification code"
                    autoComplete="one-time-code"
                    error={fieldErrors.code}
                  />
                  <small className="auth-hint">The code expires in 10 minutes. Check your spam folder if you don’t see the email.</small>
                </>
              )}
              {(stage === "password" || stage === "login") && (
                <FieldInput
                  name="password"
                  label={resetting ? "New password" : "Password"}
                  autoComplete={
                    stage === "password" ? "new-password" : "current-password"
                  }
                  forgot={
                    stage === "login" && !busy
                      ? () => changeStage("recover")
                      : undefined
                  }
                  error={fieldErrors.password}
                />
              )}
              {stage === "password" && (
                <FieldInput
                  name="confirm_password"
                  label="Confirm password"
                  autoComplete="new-password"
                  error={fieldErrors.confirm_password}
                />
              )}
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
              {stage === "code" && (
                <Button
                  variant="link"
                  disabled={busy || wait > 0}
                  onClick={() => sendCode(details)}
                >
                  {wait ? "Resend code in " + wait + "s" : "Resend code"}
                </Button>
              )}
            </form>
            {resetting ? (
              <p className="auth-alternative">
                <button
                  className="auth-link"
                  type="button"
                  disabled={busy}
                  onClick={() => changeStage("login")}
                >
                  Back to sign in
                </button>
              </p>
            ) : (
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
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

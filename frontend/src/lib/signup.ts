import { NextRequest, NextResponse } from "next/server";
import { cookie, options, read, secret, wrap } from "./web-session";

import { issueCode, verifyCode, smtpConfigured } from "./email-otp";
import { passwordError } from "./password";
import { logServiceFailure } from "./service-diagnostics";
const signupProof = cookie + "-signup";
const resetProof = cookie + "-reset";
const lifetime = 600;
const fail = (detail: string, status: number) =>
  NextResponse.json(
    { detail },
    { status, headers: { "Cache-Control": "no-store" } },
  );

export async function verificationRequest(
  req: NextRequest,
  route: string,
  headers: Headers,
) {
  const data = await req.json().catch(() => null);
  const email = typeof data?.email === "string" ? data.email.trim() : "";
  if (
    email.length > 254 ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)
  )
    return fail("Enter a valid email address.", 400);

  const reset = route.includes("reset");
  const proof = reset ? resetProof : signupProof;
  const purpose = (reset ? "reset:" : "signup:") + email;
  if (route === "auth/register" || route === "auth/reset-password") {
    const expires = read(req.cookies.get(proof)?.value, purpose);
    if (!(Number(expires) > Date.now()))
      return fail("Email verification expired. Verify your email again.", 403);
    if (
      typeof data.password !== "string" ||
      !data.password ||
      data.password !== data.confirm_password
    )
      return fail("Passwords do not match.", 400);
    const issue = passwordError(data.password);
    if (issue) return fail(issue, 400);
    const key = process.env.REGISTRATION_KEY;
    if (!key) return fail("Account services are unavailable.", 503);
    headers.set("X-Registration-Key", key);
    return JSON.stringify({
      email,
      ...(reset
        ? { verified_at_ms: Number(expires) - lifetime * 1000 }
        : { full_name: data.full_name }),
      password: data.password,
    });
  }

  const checking =
    route === "auth/check-code" || route === "auth/check-reset-code";
  if (checking && (typeof data.code !== "string" || !/^\d{6}$/.test(data.code)))
    return fail("Enter the six-digit code.", 400);
  if (!smtpConfigured() || !process.env.REGISTRATION_KEY)
    return fail(
      "Email verification is unavailable. Please try again later.",
      503,
    );
  secret();
  try {
    if (checking) {
      if (!(await verifyCode(email, reset, data.code)))
        return fail(
          "Incorrect or expired code. Request a new code if needed.",
          400,
        );
    } else if (!(await issueCode(email, reset))) {
      return fail(
        "Too many requests. Wait before requesting another code.",
        429,
      );
    }
  } catch (error) {
    logServiceFailure(checking ? "otp-check" : "otp-send", error);
    return fail("Email verification failed. Please try again later.", 503);
  }
  const reply = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  reply.cookies.set(
    proof,
    checking ? wrap(String(Date.now() + lifetime * 1000), purpose) : "",
    { ...options, maxAge: checking ? lifetime : 0 },
  );
  return reply;
}

export function clearVerification(reply: NextResponse, reset: boolean) {
  reply.cookies.set(reset ? resetProof : signupProof, "", {
    ...options,
    maxAge: 0,
  });
}

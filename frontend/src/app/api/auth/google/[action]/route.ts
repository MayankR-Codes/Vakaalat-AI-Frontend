import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { base, cookie, options, read, wrap } from "../../../../../lib/web-session";
import { safeDestination } from "../../../../../lib/utils";

const flowCookie = cookie + "-google";
const digest = (value: string) =>
  createHash("sha256").update(value).digest("base64url");
const origin = (process.env.WEB_ORIGIN || "").replace(/\/$/, "");
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
const error = (message: string, status = 503) =>
  NextResponse.json({ error: message }, { status, headers });
type Context = { params: Promise<{ action: string }> };

export async function POST(req: NextRequest, context: Context) {
  if ((await context.params).action !== "start")
    return error("Unknown action.", 404);
  if (
    !origin ||
    req.headers.get("origin") !== origin ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return error(
      "Open this site at its configured web address to sign in.",
      403,
    );
  const query = req.nextUrl.searchParams;
  const mode = query.get("mode");
  if (mode !== "login" && mode !== "register" && mode !== "link")
    return error("Invalid sign-in request.", 400);
  const next =
    mode === "link" ? "/app/account" : safeDestination(query.get("next"));
  // A native form submission also works before client-side hydration.
  const navigation = req.headers.get("sec-fetch-mode") === "navigate";
  function fail(reason: string, message: string, status = 503) {
    if (!navigation) return error(message, status);
    const page = mode === "link" ? "/app/account" : "/" + mode;
    const url = new URL(page, origin);
    url.searchParams.set("google", reason);
    if (mode !== "link") url.searchParams.set("next", next);
    return NextResponse.redirect(url, { status: 303, headers });
  }
  const session = req.cookies.get(cookie)?.value;
  if (mode === "link" && !read(session))
    return fail("expired", "Sign in again to link Google.", 401);

  const verifier = randomBytes(32).toString("base64url");
  const challenge = digest(verifier);
  try {
    const flow = wrap(
      JSON.stringify({
        mode,
        next,
        verifier,
        session: mode === "link" && session ? digest(session) : undefined,
        expires: Date.now() + 600000,
      }),
      flowCookie,
    );
    const res = await fetch(base + "auth/google/start", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challenge, origin }),
      signal: AbortSignal.timeout(90000),
    });
    if (res.status === 429)
      return fail(
        "rate_limited",
        "Too many attempts. Please wait a minute and retry.",
        429,
      );
    if (res.status === 404 || res.status === 405)
      return fail(
        "backend_missing",
        "Google sign-in is not available on the deployed backend yet.",
      );
    if (res.status === 400 || res.status === 403 || res.status === 422) {
      if (process.env.NODE_ENV === "development") {
        // Classify FastAPI errors without exposing raw responses or OAuth data.
        const detail = (await res.json().catch(() => null))?.detail;
        const fields = Array.isArray(detail)
          ? detail.flatMap((item) => item?.loc ?? [])
          : [];
        const originError = typeof detail === "string" && /\borigin\b/i.test(detail);
        const hint = originError
          ? "Check GOOGLE_FRONTEND_ORIGIN against " + origin + "."
          : fields.includes("challenge") || fields.includes("origin")
            ? "Check the backend schema for challenge and origin."
            : "Check the backend logs for POST /api/v1/auth/google/start.";
        return fail("configuration", "Google sign-in failed (HTTP " + res.status + "). " + hint);
      }
      return fail(
        "configuration",
        "Google sign-in configuration does not match this website. Contact the administrator.",
      );
    }
    if (!res.ok)
      return fail(
        "unavailable",
        "Google sign-in is unavailable. Check the backend configuration or use your password.",
      );
    const { url } = await res.json();
    if (
      typeof url !== "string" ||
      new URL(url).origin !== "https://accounts.google.com"
    )
      return fail("unavailable", "Google sign-in is unavailable.");
    const response = navigation
      ? NextResponse.redirect(url, { status: 303, headers })
      : NextResponse.json({ url }, { headers });
    response.cookies.set(flowCookie, flow, { ...options, maxAge: 600 });
    return response;
  } catch {
    return fail(
      "unavailable",
      "Couldn't start Google sign-in. Please try again.",
    );
  }
}

export async function GET(req: NextRequest, context: Context) {
  if ((await context.params).action !== "finish")
    return error("Unknown action.", 404);
  if (!origin) return error("Web origin is not configured.");
  const saved = read(req.cookies.get(flowCookie)?.value, flowCookie);
  const flow = saved ? JSON.parse(saved) : null;
  const link = flow?.mode === "link";
  const next = safeDestination(flow?.next);
  function redirect(reason?: string, token?: string) {
    const page = link
      ? "/app/account"
      : flow?.mode === "register"
        ? "/register"
        : "/login";
    const url = new URL(reason ? page : next, origin);
    if (reason) {
      url.searchParams.set("google", reason);
      if (!link) url.searchParams.set("next", next);
    }
    const response = NextResponse.redirect(url, { status: 303, headers });
    response.cookies.set(flowCookie, "", { ...options, maxAge: 0 });
    if (token) response.cookies.set(cookie, wrap(token), options);
    return response;
  }
  if (!flow || flow.expires < Date.now()) return redirect("expired");
  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  if (!code || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
    const reason = params.get("error");
    return redirect(
      reason === "cancelled" || reason === "expired" ? reason : "failed",
    );
  }
  const session = req.cookies.get(cookie)?.value;
  const token =
    link && session && digest(session) === flow.session
      ? read(session)
      : undefined;
  if (link && !token) return redirect("expired");
  try {
    const res = await fetch(base + "auth/google/exchange", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify({ code, verifier: flow.verifier }),
      signal: AbortSignal.timeout(30000),
    });
    if (res.status === 409) return redirect(link ? "mismatch" : "existing");
    if (res.status === 401) return redirect("expired");
    if (!res.ok) return redirect("failed");
    const { access_token } = await res.json();
    if (typeof access_token !== "string" || !access_token)
      return redirect("failed");
    return redirect(undefined, access_token);
  } catch {
    return redirect("failed");
  }
}

import { verificationRequest, clearVerification } from "@/lib/signup";
export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { multipartBytes, uploadMB } from "@/lib/upload-limits";
import {
  base,
  production,
  cookie,
  options,
  secret,
  wrap,
  read,
} from "@/lib/web-session";
const getRoutes = new Set([
  "auth/session",
  "auth/me",
  "auth/tutor-access-check",
  "audio/voices",
  "offense/law-map",
  "offense/history",
  "tutor/history",
  "tutor/quiz/history",
]);
const files = new Set([
  "audio/transcribe",
  "offense/identify-voice",
  "tutor/quiz/grade-file",
  "tutor/irac-coach-file",
]);
const posts = new Set([
  "auth/login",
  "auth/register",
  "auth/send-code",
  "auth/check-code",
  "auth/send-reset-code",
  "auth/check-reset-code",
  "auth/reset-password",
  "auth/logout",
  "auth/subscribe",
  "offense/identify",
  "audio/synthesize",
  "tutor/explain",
  "tutor/quiz/generate",
  "tutor/quiz/grade",
  "tutor/irac-coach",
  ...files,
]);
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers });
const fail = (detail: string, status: number) => json({ detail }, status);
function clear(response: NextResponse) {
  response.cookies.set(cookie, "", { ...options, maxAge: 0 });
  return response;
}
async function proxy(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const route = (await context.params).path.join("/");
  const post = req.method === "POST";
  if (!(post ? posts : getRoutes).has(route))
    return fail("Unknown route.", 404);
  const host = req.headers.get("host") || "";
  const origin =
    process.env.WEB_ORIGIN ||
    (!production && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
      ? "http://" + host
      : "");
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (
    post &&
    (!origin ||
      req.headers.get("origin") !== origin ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return fail("Invalid request origin.", 403);
  const activation =
    !production && local && process.env.ENABLE_LOCAL_ACTIVATION === "true";
  if (route === "auth/logout") return clear(json({ ok: true }));
  if (route === "auth/subscribe" && !activation)
    return fail("Local activation is disabled.", 403);
  const value = req.cookies.get(cookie)?.value;
  const token = read(value);
  const login = ["auth/login", "auth/register"].includes(route);
  const session = route === "auth/session";
  if (session && !token)
    return value
      ? clear(
          json({
            user: null,
            access: false,
            notice: "Session expired. Sign in again.",
          }),
        )
      : json({ user: null, access: false });
  const verification = [
    "auth/send-code",
    "auth/check-code",
    "auth/send-reset-code",
    "auth/check-reset-code",
    "auth/reset-password",
    "auth/register",
  ].includes(route);
  const requiresSession =
    !verification &&
    !login &&
    (route.startsWith("tutor/") ||
      route.startsWith("auth/") ||
      route === "offense/history");
  if (!token && requiresSession) return fail("Sign in to continue.", 401);
  let suffix = "";
  if (route === "offense/history" || route === "tutor/history") {
    const before = req.nextUrl.searchParams.get("before_id");
    if (before !== null) {
      if (!/^[1-9]\d*$/.test(before) || !Number.isSafeInteger(Number(before)))
        return fail("Invalid history cursor.", 400);
      suffix = "?before_id=" + before;
    }
  }
  if (route === "offense/law-map") {
    const search = new URLSearchParams();
    for (const key of ["query", "act", "section"]) {
      const v = req.nextUrl.searchParams.get(key);
      if (v && v.length > 150)
        return fail("Use a section number or short phrase.", 400);
      if (v) search.set(key, v);
    }
    suffix = "?" + search;
  }
  const outgoing = new Headers();
  // Incident analysis also works anonymously. Include the session when
  // available so signed-in searches appear in the user's history.
  if (
    token &&
    (requiresSession ||
      route === "offense/identify" ||
      route === "offense/identify-voice")
  )
    outgoing.set("authorization", "Bearer " + token);
  if (post) {
    const type = req.headers.get("content-type") || "";
    if (
      !(files.has(route)
        ? type.startsWith("multipart/form-data;")
        : type.startsWith("application/json"))
    )
      return fail("Unsupported content type.", 415);
    const length = Number(req.headers.get("content-length"));
    if (!length || !Number.isSafeInteger(length))
      return fail("Request size required.", 411);
    if (files.has(route) && length > multipartBytes)
      return fail(`File too large. Choose a file up to ${uploadMB} MB.`, 413);
    if (!files.has(route) && length > 256 * 1024)
      return fail("Request too large. Shorten your text.", 413);
    outgoing.set("content-type", type);
  }
  const accessController = session ? new AbortController() : undefined;
  try {
    if (login) secret();
    const body = verification
      ? await verificationRequest(req, route, outgoing)
      : post
        ? await req.arrayBuffer()
        : undefined;
    if (body instanceof NextResponse) return body;
    const init = {
      headers: outgoing,
      method: req.method,
      redirect: "error",
      cache: "no-store",
      body,
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(240000)]),
    } satisfies RequestInit;
    // Both checks use the same token. Preserve profile error handling even
    // if the access check fails first or the session has expired.
    const accessRequest = accessController
      ? fetch(base + "auth/tutor-access-check", {
          ...init,
          signal: AbortSignal.any([init.signal, accessController.signal]),
        }).catch(() => null)
      : undefined;
    const res = await fetch(
      base + (session ? "auth/me" : route + suffix),
      init,
    );
    if (!res.ok) {
      if (res.status === 401 && !login)
        return clear(
          session
            ? json({
                user: null,
                access: false,
                notice: "Session expired. Sign in again.",
              })
            : fail("Session expired. Sign in again.", 401),
        );
      if (res.status >= 500)
        return fail(
          route.startsWith("audio/")
            ? "Audio processing is unavailable. Try again or use text."
            : "The service couldn't complete this request. Try again later.",
          res.status,
        );
      const { detail } = await res.json();
      return json(
        {
          detail: Array.isArray(detail)
            ? detail.map(({ loc, msg }: { loc: string[]; msg: string }) => ({
                loc,
                msg,
              }))
            : detail,
        },
        res.status,
      );
    }
    if (route === "audio/synthesize")
      return new NextResponse(res.body, {
        headers: { ...headers, "Content-Type": "audio/mpeg" },
      });
    const data = await res.json();
    if (route === "auth/reset-password") {
      const reply = json({ ok: true });
      clearVerification(reply, true);
      return clear(reply);
    }
    if (login) {
      const reply = json(data.user, res.status);
      if (route === "auth/register") clearVerification(reply, false);
      reply.cookies.set(cookie, wrap(data.access_token), options);
      return reply;
    }
    if (session) {
      const access = await accessRequest;
      if (!access)
        return fail("Unable to check study access. Please retry.", 503);
      if (access.status === 401)
        return clear(
          json({
            user: null,
            access: false,
            notice: "Session expired. Sign in again.",
          }),
        );
      if (!access.ok && ![402, 403].includes(access.status))
        return fail("Unable to check study access. Please retry.", 503);
      const a = await access.json();
      return json({
        user: data,
        access: access.ok && a.access,
        plan: a.plan,
        expires_at: a.expires_at,
        notice: a.detail,
        activation,
      });
    }
    return json(data);
  } catch {
    return fail(
      "Can't reach Vakalat right now. Check your connection and try again.",
      503,
    );
  } finally {
    // Stop the parallel check if the profile request returned early.
    accessController?.abort();
  }
}
export { proxy as GET, proxy as POST };

import { expect, test } from "@playwright/test";
import { NextRequest } from "next/server";

test("Google start supports fetch and native navigation and reports missing backend routes", async () => {
  const origin = "http://localhost:3001";
  const oldOrigin = process.env.WEB_ORIGIN;
  const oldKey = process.env.WEB_SESSION_KEY;
  const originalFetch = globalThis.fetch;
  process.env.WEB_ORIGIN = origin;
  process.env.WEB_SESSION_KEY = "a".repeat(64);
  try {
    const { POST } = await import("../src/app/api/auth/google/[action]/route");
    const context = { params: Promise.resolve({ action: "start" }) };
    const request = (native = false) =>
      new NextRequest(
        origin + "/api/auth/google/start?mode=login&next=/app/history",
        {
          method: "POST",
          headers: {
            Origin: origin,
            ...(native ? { "Sec-Fetch-Mode": "navigate" } : {}),
          },
        },
      );
    const url = "https://accounts.google.com/o/oauth2/v2/auth?state=test";
    globalThis.fetch = async (_input, init) => {
      const body = JSON.parse(String(init?.body));
      expect(body.origin).toBe(origin);
      expect(body.challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
      return Response.json({ url });
    };
    const json = await POST(request(), context);
    expect(json.status).toBe(200);
    expect(await json.json()).toEqual({ url });
    expect(json.headers.get("set-cookie")).toContain("HttpOnly");
    const native = await POST(request(true), context);
    expect(native.status).toBe(303);
    expect(native.headers.get("location")).toBe(url);
    expect(native.headers.get("set-cookie")).toContain("HttpOnly");

    globalThis.fetch = async () =>
      Response.json({ detail: "Invalid frontend origin" }, { status: 400 });
    const denied = await POST(request(), context);
    expect(denied.status).toBe(503);
    expect(denied.headers.get("set-cookie")).toBeNull();
    expect((await denied.json()).error).toContain("Google sign-in");
    const deniedForm = await POST(request(true), context);
    expect(new URL(deniedForm.headers.get("location")!).searchParams.get("google")).toBe("configuration");

    globalThis.fetch = async () => new Response(null, { status: 404 });
    const missing = await POST(request(), context);
    expect(missing.status).toBe(503);
    expect(await missing.json()).toEqual({
      error: "Google sign-in is not available on the deployed backend yet.",
    });
    const nativeMissing = await POST(request(true), context);
    expect(nativeMissing.status).toBe(303);
    const location = new URL(nativeMissing.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("google")).toBe("backend_missing");
    expect(location.searchParams.get("next")).toBe("/app/history");
  } finally {
    globalThis.fetch = originalFetch;
    if (oldOrigin === undefined) delete process.env.WEB_ORIGIN;
    else process.env.WEB_ORIGIN = oldOrigin;
    if (oldKey === undefined) delete process.env.WEB_SESSION_KEY;
    else process.env.WEB_SESSION_KEY = oldKey;
  }
});

import { test, expect } from "@playwright/test";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/v1/[...path]/route";
import {
  issueCode,
  smtpOptions,
  verificationMessage,
} from "../src/lib/email-otp";
import {
  neonErrorCode,
  providerFailure,
  ServiceError,
} from "../src/lib/service-diagnostics";
import { randomBytes } from "node:crypto";

test("SMTP config uses TLS and redacts raw provider failures", () => {
  const env = process.env;
  try {
    process.env = {
      ...env,
      SMTP_USER: " reader@example.org ",
      SMTP_APP_PASSWORD: "xxxx xxxx xxxx xxxx",
      SMTP_PORT: "587",
    };
    expect(smtpOptions()).toMatchObject({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "reader@example.org", pass: "xxxxxxxxxxxxxxxx" },
    });
    process.env.SMTP_PORT = "465";
    expect(smtpOptions()).toMatchObject({
      port: 465,
      secure: true,
      requireTLS: false,
    });
    process.env.SMTP_PORT = "25";
    expect(() => smtpOptions()).toThrow(ServiceError);
    const failure = providerFailure("smtp.delivery", {
      code: "EAUTH",
      responseCode: 535,
      message: "private credential or recipient",
    });
    expect(failure).toMatchObject({
      stage: "smtp.delivery",
      code: "EAUTH",
      status: 535,
    });
    expect(failure.message).not.toContain("private credential");
    expect(
      neonErrorCode({
        message: 'password authentication failed for user "private"',
      }),
    ).toBe("DATABASE_AUTH_FAILED");
    expect(neonErrorCode({ code: "28P01", message: "private" })).toBe("28P01");
    expect(neonErrorCode({ message: "private credential" })).toBeUndefined();
  } finally {
    process.env = env;
  }
});

test("verification emails contain the code and expiry in both formats", () => {
  for (const reset of [false, true]) {
    const message = verificationMessage(reset, "123456");
    expect(message.subject).toContain(reset ? "Reset" : "Verify");
    for (const body of [message.text, message.html]) {
      expect(body).toContain("123456");
      expect(body).toContain("10 minutes");
    }
  }
  expect(() => verificationMessage(false, "<script>")).toThrow();
});

test("signup binds provider approval to the email and strips confirmation before FastAPI", async () => {
  const original = global.fetch;
  const env = process.env;
  const origin = "http://localhost:3107";
  process.env = {
    ...env,
    WEB_ORIGIN: origin,
    WEB_SESSION_KEY: randomBytes(32).toString("hex"),
    SMTP_USER: "test@example.org",
    SMTP_APP_PASSWORD: "test",
    OTP_DATABASE_URL: "postgresql://test:test@ep-test.neon.tech/vakalat_db",
    REGISTRATION_KEY: "test-key",
  };
  const email = "reader@example.org";
  const account = { email, full_name: "Test Reader", password: "Testing123!" };
  const data = { ...account, confirm_password: account.password };
  let calls = 0;
  const stored = new Map<string, { hash: string; consumed: boolean }>();
  let code = "";
  const mail = async (address: string, reset: boolean, otp: string) => {
    expect(address).toBe(email);
    expect(otp).toMatch(/^\d{6}$/);
    expect(typeof reset).toBe("boolean");
    code = otp;
  };
  global.fetch = async (url, init) => {
    if (String(url).endsWith("/sql")) {
      const { query, params } = JSON.parse(String(init!.body));
      if (query.includes("INSERT INTO public.email_verification_codes")) {
        if (stored.has(params[0])) return Response.json({ rows: [] });
        stored.set(params[0], { hash: params[1], consumed: false });
        return Response.json({ rows: [{ challenge_id: params[2] }] });
      }
      if (query.includes("email_verification_budget"))
        return Response.json({ rows: [{ sends: 1 }] });
      if (query.includes("RETURNING consumed AS approved")) {
        const current = stored.get(params[0]);
        if (!current || current.consumed) return Response.json({ rows: [] });
        current.consumed = current.hash === params[1];
        return Response.json({
          rows: [{ approved: current.consumed ? "t" : "f" }],
        });
      }
      throw new Error("Unexpected SQL");
    }
    calls++;
    expect(new Headers(init!.headers).get("X-Registration-Key")).toBe(
      "test-key",
    );
    if (String(url).endsWith("auth/reset-password")) {
      expect(JSON.parse(String(init!.body))).toEqual({
        email,
        password: account.password,
        verified_at_ms: expect.any(Number),
      });
      return Response.json({ ok: true });
    }
    expect(JSON.parse(String(init!.body))).toEqual(account);
    return Response.json(
      { access_token: "private", user: { email } },
      { status: 201 },
    );
  };
  function post(action: string, input: object, cookie = "") {
    const body = JSON.stringify(input);
    return POST(
      new NextRequest(origin + "/api/v1/auth/" + action, {
        method: "POST",
        headers: {
          origin,
          cookie,
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
        body,
      }),
      { params: Promise.resolve({ path: ["auth", action] }) },
    );
  }
  try {
    expect((await post("register", data)).status).toBe(403);
    expect(await issueCode(email, false, mail)).toBe(true);
    expect(await issueCode(email, false, mail)).toBe(false);
    expect(await issueCode(email, false, mail)).toBe(false);
    const wrong = await post("check-code", {
      email,
      code: code === "111111" ? "222222" : "111111",
    });
    expect(wrong.status).toBe(400);
    expect(wrong.headers.has("set-cookie")).toBeFalsy();
    const verified = await post("check-code", { email, code });
    expect(verified.status).toBe(200);
    expect((await post("check-code", { email, code })).status).toBe(400);
    const proof = verified.headers.get("set-cookie")!.split(";")[0];
    expect(
      (await post("register", { ...data, email: "other@example.org" }, proof))
        .status,
    ).toBe(403);
    expect(
      (
        await post(
          "register",
          { ...data, confirm_password: "different" },
          proof,
        )
      ).status,
    ).toBe(400);
    expect(calls).toBe(0);
    const registered = await post("register", data, proof);
    expect(registered.status).toBe(201);
    expect(await registered.json()).toEqual({ email });
    expect(calls).toBe(1);
    expect((await post("reset-password", data, proof)).status).toBe(403);
    expect(await issueCode(email, true, mail)).toBe(true);
    const reset = await post("check-reset-code", { email, code });
    const ticket = reset.headers.get("set-cookie")!.split(";")[0];
    expect((await post("register", data, ticket)).status).toBe(403);
    for (const password of [
      "Ab1!x",
      "abcde1!",
      "ABCDE1!",
      "Abcdef!",
      "Abcde1 ",
      "Ab1!" + "a".repeat(69),
    ]) {
      const weak = { email, password, confirm_password: password };
      expect((await post("reset-password", weak, ticket)).status).toBe(400);
      expect((await post("register", weak, proof)).status).toBe(400);
    }
    expect((await post("reset-password", data, ticket)).status).toBe(200);
    expect(calls).toBe(2);
  } finally {
    global.fetch = original;
    process.env = env;
  }
});

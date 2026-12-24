import { test, expect } from "@playwright/test";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { POST } from "../src/app/api/feedback/route";

test("feedback server validates input and sends a parameterized insert", async () => {
  const original = global.fetch;
  const env = process.env;
  const origin = "http://localhost:3107";
  const id = randomUUID();
  const message = "It's useful for law students.";
  process.env = {
    ...env,
    WEB_ORIGIN: origin,
    FEEDBACK_DATABASE_URL:
      "postgresql://test:test@ep-test-pooler.c-5.ap-southeast-1.aws.neon.tech/vakalat_db",
    OTP_DATABASE_URL: "",
  };
  function send(message: string, rating: number | null, source = origin) {
    const body = JSON.stringify({ id, message, rating });
    return POST(
      new NextRequest(origin + "/api/feedback", {
        method: "POST",
        headers: {
          origin: source,
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
        body,
      }),
    );
  }
  let calls = 0;
  try {
    global.fetch = async (url, init) => {
      calls++;
      expect(String(url)).toBe(
        "https://api.c-5.ap-southeast-1.aws.neon.tech/sql",
      );
      const { query, params } = JSON.parse(String(init!.body));
      expect(query).not.toContain(message);
      expect(params).toEqual([
        id,
        calls === 2 ? null : "4",
        calls === 3 ? "x".repeat(5000) : message,
      ]);
      return Response.json({ command: "INSERT", rows: [] });
    };
    expect((await send("  ", 4)).status).toBe(400);
    expect((await send(message, 6)).status).toBe(400);
    expect((await send(message, 4, "https://other.example")).status).toBe(403);
    expect(calls).toBe(0);
    expect((await send(message, 4)).status).toBe(200);
    expect((await send(message, null)).status).toBe(200);
    expect((await send("x".repeat(5000), 4)).status).toBe(200);
    // In production OTP_DATABASE_URL is the verified connection for both tables.
    process.env.OTP_DATABASE_URL =
      "postgresql://test:working@ep-test-pooler.c-5.ap-southeast-1.aws.neon.tech/vakalat_db";
    global.fetch = async (_url, init) => {
      expect(new Headers(init!.headers).get("Neon-Connection-String")).toBe(
        process.env.OTP_DATABASE_URL,
      );
      return Response.json({ rows: [{ id }] });
    };
    expect((await send(message, 4)).status).toBe(200);
    global.fetch = async () => new Response(null, { status: 500 });
    expect((await send(message, null)).status).toBe(503);
  } finally {
    global.fetch = original;
    process.env = env;
  }
});

test("homepage feedback retains failed drafts and footer links work", async ({
  page,
}) => {
  const requests: { id: string; rating: number; message: string }[] = [];
  await page.route("**/api/feedback", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill(
      requests.length === 1
        ? { status: 503, json: {} }
        : { json: { ok: true } },
    );
  });
  await page.goto("/#feedback");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#faq + #feedback")).toHaveCount(1);
  for (const width of [1440, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  const comment = page.getByLabel("Your feedback", { exact: true });
  await comment.fill("More examples please");
  await page.getByRole("button", { name: "4 stars" }).click();
  const send = page.getByRole("button", { name: "Send feedback" });
  await send.click();
  await expect(page.locator("#feedback [role=alert]")).toBeVisible();
  await expect(comment).toHaveValue("More examples please");
  await send.click();
  await expect(page.getByText("Thanks for your feedback.")).toBeVisible();
  expect(requests[0]).toEqual(requests[1]);
  expect(requests[0].rating).toBe(4);
  const footer = page.locator("footer");
  for (const href of [
    "/about",
    "/privacy",
    "https://www.linkedin.com/in/mayank-rana-mr/",
    "https://github.com/MayankR-Codes",
    "https://www.instagram.com/sleepy._.mayank/",
  ]) {
    await expect(footer.locator('a[href="' + href + '"]')).toHaveCount(1);
  }
});

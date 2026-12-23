import { expect, test } from "@playwright/test";

test("Google sign-in retains a safe destination and handles an unavailable provider", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/session", (r) =>
    r.fulfill({ json: { user: null, access: false } }),
  );
  await page.route("**/api/auth/google/start?*", (r) =>
    r.fulfill({ status: 503, json: { error: "Google sign-in unavailable." } }),
  );
  for (const path of ["login", "register"]) {
    await page.goto("/" + path + "?next=/app/history");
    const start = page.waitForRequest("**/api/auth/google/start?*");
    await page.getByRole("button", { name: "Continue with Google" }).click();
    const request = await start;
    expect(request.method()).toBe("POST");
    const params = new URL(request.url()).searchParams;
    expect(params.get("mode")).toBe(path);
    expect(params.get("next")).toBe("/app/history");
    await expect(page.getByText("Google sign-in unavailable.")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeEnabled();
  }
});

test("Google start rejects cross-site requests and finish requires the browser cookie", async ({
  request,
}) => {
  const rejected = await request.post("/api/auth/google/start?mode=login", {
    headers: { Origin: "https://invalid.example" },
  });
  expect(rejected.status()).toBe(403);
  const finish = await request.get(
    "/api/auth/google/finish?code=invalid&next=https://invalid.example",
    { maxRedirects: 0 },
  );
  expect(finish.status()).toBe(303);
  const location = new URL(finish.headers().location);
  expect(location.pathname).toBe("/login");
  expect(location.searchParams.get("google")).toBe("expired");
  expect(location.searchParams.get("next")).toBe("/app");
});

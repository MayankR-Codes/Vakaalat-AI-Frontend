import { expect, test } from "@playwright/test";

test("switching auth modes keeps only the email and return destination", async ({
  page,
}) => {
  await page.goto("/login?next=/app/quiz");
  const email = page.getByLabel("Email", { exact: true });
  const password = page.getByLabel("Password", { exact: true });
  for (const [label, path, address] of [
    ["Create account", "/register", "one@example.org"],
    ["Sign in", "/login", "two@example.org"],
  ]) {
    await email.fill(address);
    if (path === "/register") await password.fill("example password");
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(path + "?next=/app/quiz");
    await expect(email).toHaveValue(address);
    if (path === "/register") await expect(password).toHaveCount(0);
    else await expect(password).toHaveValue("");
  }
});

for (const [width, height] of [
  [1366, 650],
  [1920, 900],
  [390, 844],
]) {
  test(`both auth forms fit at ${width}×${height} with inline errors`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (const path of ["/register", "/login"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);
      const size = () =>
        page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
        ]);
      expect(await size()).toEqual([width, height]);
      await page.locator('form[novalidate] button[type="submit"]').click();
      await expect(page.locator("input[aria-invalid=true]")).toHaveCount(2);
      expect(await size()).toEqual([width, height]);
    }
  });
}

test("manual signup requires a valid code and matching passwords", async ({
  page,
}) => {
  const email = "reader@example.org";
  let submitted;
  await page.route("**/api/v1/auth/send-code", (route) =>
    route.fulfill({ json: { ok: true } }),
  );
  await page.route("**/api/v1/auth/check-code", (route) =>
    route.fulfill(
      route.request().postDataJSON().code === "012345"
        ? { json: { ok: true } }
        : { status: 400, json: { detail: "Incorrect code." } },
    ),
  );
  await page.route("**/api/v1/auth/register", (route) => {
    submitted = route.request().postDataJSON();
    return route.fulfill({
      status: 409,
      json: { detail: "Account already exists." },
    });
  });
  await page.goto("/register");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Full name").fill("Reader One");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send code", exact: true }).click();
  await expect(page.getByText(/Resend code in/)).toBeDisabled();
  const code = page.getByLabel("Verification code");
  await code.fill("111111");
  await page.getByText("Verify email", { exact: true }).click();
  await expect(page.getByText("Incorrect code.")).toBeVisible();
  await expect(page.locator("#password")).toHaveCount(0);
  await code.fill("012345");
  await page.getByText("Verify email", { exact: true }).click();
  await page.locator("#password").fill("Testing123!");
  await page.locator("#confirm_password").fill("Testing124!");
  await page.getByText("Create account", { exact: true }).click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  expect(submitted).toBeUndefined();
  await page.locator("#confirm_password").fill("Testing123!");
  await page.getByText("Create account", { exact: true }).click();
  await expect(page.getByText("Account already exists.")).toBeVisible();
  expect(submitted).toEqual({
    email,
    full_name: "Reader One",
    password: "Testing123!",
    confirm_password: "Testing123!",
  });
  await page.getByText("Change email").click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email);
  await expect(page.locator("#password")).toHaveCount(0);
});

test("registration proxy rejects missing verification", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/api/v1/auth/register", {
    headers: { Origin: baseURL! },
    data: {
      email: "reader@example.org",
      password: "example",
      confirm_password: "example",
      full_name: "Reader One",
    },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).detail).toContain("verification expired");
});

test("forgot password verifies email, enforces rules and returns to login", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const email = "reader@example.org";
  let resets = 0;
  await page.route("**/auth/send-reset-code", (route) =>
    route.fulfill({ json: { ok: true } }),
  );
  await page.route("**/auth/check-reset-code", (route) =>
    route.fulfill(
      route.request().postDataJSON().code === "123456"
        ? { json: { ok: true } }
        : { status: 400, json: { detail: "Invalid code." } },
    ),
  );
  await page.route("**/auth/reset-password", (route) => {
    resets++;
    expect(route.request().postDataJSON()).toEqual({
      email,
      password: "Ab12!c",
      confirm_password: "Ab12!c",
    });
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  const address = page.locator("#email");
  await address.fill(email);
  await page.getByText("Forgot password?").click();
  await expect(address).toHaveValue(email);
  await page.getByText("Send reset code").click();
  await page.locator("#code").fill("000000");
  await page.getByText("Verify email", { exact: true }).click();
  await expect(page.getByText("Invalid code.")).toBeVisible();
  await expect(page.locator("#password")).toHaveCount(0);
  await page.locator("#code").fill("123456");
  await page.getByText("Verify email", { exact: true }).click();
  const pw = page.locator("#password");
  const confirm = page.locator("#confirm_password");
  const submit = page.getByRole("button", {
    name: "Reset password",
    exact: true,
  });
  await expect(page.locator("#password-rules li")).toHaveCount(5);
  await pw.fill("weak12");
  await confirm.fill("weak12");
  await submit.click();
  await expect(page.locator("#password-rules .met")).toHaveCount(3);
  expect(resets).toBe(0);
  await pw.fill("Ab12!c");
  await expect(page.locator("#password-rules .met")).toHaveCount(5);
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  await confirm.fill("Ab12!c");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await submit.click();
  await expect(page.getByText(/Password updated/)).toBeVisible();
  await expect(address).toHaveValue(email);
  await expect(pw).toHaveValue("");
  expect(resets).toBe(1);
});

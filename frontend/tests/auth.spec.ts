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
    await password.fill("example password");
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(path + "?next=/app/quiz");
    await expect(email).toHaveValue(address);
    await expect(password).toHaveValue("");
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
      await page.locator('button[type="submit"]').click();
      await expect(page.locator("input[aria-invalid=true]")).toHaveCount(
        path === "/register" ? 3 : 2,
      );
      expect(await size()).toEqual([width, height]);
    }
  });
}

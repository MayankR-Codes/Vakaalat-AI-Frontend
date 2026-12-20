import { test, expect } from "@playwright/test";
test("responsive landing and sample question handoff", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({ json: { user: null, access: false } }),
  );
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  for (const width of [1440, 1024, 768, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 820 : 970 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: info.outputPath(width + ".png") });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByLabel("Select sample question").selectOption("2");
  await page.getByRole("link", { name: "Try it" }).click();
  await expect(page.getByRole("blockquote")).toContainText("What counts as snatching?");
  expect(errors).toEqual([]);
});

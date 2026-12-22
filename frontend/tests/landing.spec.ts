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
  await expect(page.locator(".tools-list > a")).toHaveCount(5);
  await expect(page.locator("#example-source")).toContainText(
    "Section 2(t) · PDF page 3",
  );
  await page.getByRole("link", { name: "Try it" }).click();
  await expect(page.getByRole("blockquote")).toContainText(
    "What replaced IPC Section 420?",
  );
  expect(errors).toEqual([]);
});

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
  await expect(page.getByRole("link", { name: "Gmail" })).toHaveAttribute(
    "href", "mailto:mayank.rana.mr12@gmail.com",
  );
  await expect(page.locator(".photobox .sample")).toHaveCount(1);
  await expect(page.locator("#example-source")).toContainText(
    "Section 2(t) · PDF page 3",
  );
  await page.getByRole("link", { name: "Try it" }).click();
  await expect(page.getByRole("blockquote")).toContainText(
    "What replaced IPC Section 420?",
  );
  expect(errors).toEqual([]);
});

test("collapsed mobile pill keeps the logo, centered name and right drawer trigger", async ({
  page,
}, info) => {
  await page.route("**/api/v1/auth/session", (r) =>
    r.fulfill({
      json: { user: { id: 1, full_name: "Test Reader" }, access: true },
    }),
  );
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 360));
  const pill = page.locator('.landing-header[data-floating="true"] .head-row');
  await expect(pill).toBeVisible();
  await expect(
    pill.getByRole("button", { name: "Account menu" }),
  ).toBeVisible();
  const menu = pill.getByRole("button", { name: "Open navigation" });
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(
      pill.getByRole("button", { name: "Account menu" }),
    ).toHaveCount(0);
    await expect(pill.locator(".brand span")).toBeVisible();
    const logo = (await pill.locator(".brand svg").boundingBox())!;
    const name = (await pill.locator(".brand span").boundingBox())!;
    const trigger = (await menu.boundingBox())!;
    expect(logo.x + logo.width).toBeLessThan(name.x);
    expect(Math.abs(name.x + name.width / 2 - width / 2)).toBeLessThan(2);
    expect(trigger.x).toBeGreaterThan(name.x + name.width);
    await page.screenshot({
      path: info.outputPath("pill-" + width + ".png"),
      clip: { x: 0, y: 0, width, height: 98 },
    });
  }
  await menu.click();
  await expect(
    page.getByRole("dialog").getByRole("link", { name: "Account" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
});

import { expect, test } from "@playwright/test";

for (const signedIn of [false, true]) {
  test(`sidebar waits for the session and shows only ${signedIn ? "Account" : "Sign in"}`, async ({
    page,
  }) => {
    let resolve!: () => void;
    const pending = new Promise<void>((ready) => {
      resolve = ready;
    });
    await page.route("**/api/v1/auth/session", async (route) => {
      await pending;
      await route.fulfill({
        json: {
          user: signedIn ? { full_name: "Example Reader" } : null,
          access: false,
        },
      });
    });
    await page.goto("/app/irac");
    const sidebar = page.getByRole("complementary");
    const account = sidebar.getByRole("link", { name: "Account" });
    const login = sidebar.getByRole("link", { name: "Sign in" });
    await expect(sidebar).toBeVisible();
    await expect(account.or(login)).toHaveCount(0);
    resolve();
    for (const state of ["Collapse sidebar", "Expand sidebar"]) {
      await expect(signedIn ? account : login).toBeVisible();
      await expect(signedIn ? login : account).toHaveCount(0);
      await sidebar.getByRole("button", { name: state }).click();
    }
    if (!signedIn)
      await expect(page.locator(".gate p")).toHaveText(
        "Sign in with an account that has study access to get IRAC feedback.",
      );
  });
}

test("incident menus support keyboard navigation and preserve the indexed Act value", async ({
  page,
}) => {
  await page.route("**/api/v1/offense/identify", (route) =>
    route.fulfill({ status: 503, json: { detail: "Unavailable" } }),
  );
  await page.goto("/app/offense");
  const lang = page.getByRole("button", { name: /Answer language/ });
  const act = page.getByRole("button", { name: /Filter by Act/ });
  await lang.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(lang).toContainText("हिन्दी");
  await act.press("Enter");
  await page.getByRole("combobox").fill("sakshya");
  await expect(page.getByRole("option")).toHaveText("BSA");
  await page.keyboard.press("Enter");
  await act.click();
  await expect(page.getByRole("option", { selected: true })).toHaveText("BSA");
  await page.keyboard.press("Escape");
  await expect(act).toBeFocused();
  await page.getByRole("button", { name: "Bag theft" }).click();
  const sent = page.waitForRequest("**/api/v1/offense/identify");
  await page.getByRole("button", { name: "Analyse incident" }).click();
  expect((await sent).postDataJSON()).toMatchObject({
    language: "hi",
    filter_act: "BNSA",
  });
});

test("sidebar preference survives reload and leaves the mobile drawer alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto("/app");
  await expect(page.locator(".home-list a")).toHaveCount(5);
  await expect(page.locator(".home-list")).toBeInViewport({ ratio: 1 });
  const sidebar = page.getByRole("complementary");
  const panel = page.getByRole("main");
  await expect(sidebar).toHaveCSS("width", "248px");
  await expect(panel).toHaveCSS("border-radius", "28px");
  await panel.focus();
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => panel.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(sidebar).toHaveCSS("width", "72px");
  expect(await sidebar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
    0,
  );
  const response = await page.reload();
  expect(await response?.text()).toContain('data-collapsed="true"');
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toHaveAttribute("aria-expanded", "false");
  const offense = sidebar.getByRole("link", { name: "Offense Identifier" });
  await offense.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Offense Identifier");
  await offense.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tooltip")).toHaveText("Law Tutor");
  const info = sidebar.getByRole("button", { name: "About and privacy" });
  await info.press("Enter");
  await page.keyboard.press("Tab");
  await expect(sidebar.getByRole("link", { name: "About" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(info).toBeFocused();
  await expect(info).toHaveAttribute("aria-expanded", "false");
  await panel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await offense.click();
  await expect(offense).toHaveAttribute("aria-current", "page");
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(
    page.getByRole("button", { name: "Analyse incident" }),
  ).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sidebar).toBeHidden();
  await expect(panel).toHaveCSS("width", "390px");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Law Tutor")).toBeVisible();
  await expect(drawer.getByText("Privacy")).toBeVisible();
  await expect(drawer.getByText("Sign in")).toBeVisible();
});

test("incident entry respects composition, newlines, length and a pending request", async ({
  page,
}) => {
  const queries: string[] = [];
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/v1/offense/identify", async (route) => {
    queries.push(route.request().postDataJSON().query);
    await pending;
    await route.fulfill({ status: 503, json: { detail: "Please try again." } });
  });
  await page.goto("/app/offense");
  const input = page.getByRole("textbox");
  const send = page.getByRole("button", { name: "Analyse incident" });
  await input.fill(" abc ");
  await expect(page.locator("#incident-message")).toHaveCount(0);
  await input.press("Enter");
  await expect(page.locator("#incident-message")).toHaveText(
    "Enter at least 5 characters.",
  );
  await input.fill("x".repeat(2000));
  await expect(page.locator("#incident-message")).toContainText("limit");
  await expect(send).toBeEnabled();
  await page.keyboard.insertText("extra");
  await expect(input).toHaveValue("x".repeat(2000) + "extra");
  await expect(send).toBeDisabled();
  await input.press("Enter");
  const hindi = "मेरा बैग चोरी हो गया";
  await input.fill(hindi);
  await input.dispatchEvent("compositionstart");
  await input.press("Enter");
  await input.dispatchEvent("compositionend");
  await expect(send).toBeEnabled();
  await input.fill(hindi);
  await input.press("Shift+Enter");
  await expect(input).toHaveValue(hindi + "\n");
  await page.keyboard.insertText("कल");
  await input.press("Enter");
  await expect(send).toBeDisabled();
  await input.press("Enter");
  finish();
  await expect(page.locator("#request-error")).toHaveText("Please try again.");
  expect(queries).toEqual([hindi + "\nकल"]);
});

test("incident retry, source navigation and independent submissions", async ({
  page,
}) => {
  const requests: unknown[] = [];
  await page.route("**/api/v1/offense/identify", (route) => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1)
      return route.fulfill({ status: 503, json: { detail: "Please retry." } });
    return route.fulfill({
      json: {
        primary_offense: requests.length === 2 ? "Child abuse" : "Theft",
        primary_act: "Illustrative Act",
        sections: [],
        plain_explanation: "Example [2]. " + "An explanation. ".repeat(300),
        recommended_action: "Example next step",
        source_citations: ["First passage", "Second passage"],
      },
    });
  });
  await page.goto("/app/offense");
  const input = page.getByLabel("What happened?");
  const draft = "An incident description";
  await input.fill(draft);
  await input.press("Enter");
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(input).toHaveValue(draft);
  await page.getByRole("button", { name: "Retry" }).click();
  const panel = page.locator(".incident-sources");
  await expect(page.locator('a[href="tel:1098"]')).toBeVisible();
  await expect(page.locator('a[href="tel:112"]')).toBeVisible();
  expect(requests[1]).toEqual(requests[0]);
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: /Open citation 2/ }).click();
  await expect(panel.locator("details[open] summary")).toContainText(
    "Second passage",
  );
  await page.getByRole("button", { name: "Expand sources" }).click();
  await expect(panel).toHaveAttribute("data-expanded", "true");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollHeight - innerHeight,
    ),
  ).toBe(0);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  const area = page.locator(".incident-scroll");
  await area.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const box = page.locator(".incident-box");
  const bottom = await box.boundingBox();
  const answer = await page.locator(".answer").boundingBox();
  expect(answer!.y + answer!.height).toBeLessThan(bottom!.y);
  await page.getByRole("button", { name: /View sources/ }).click();
  await input.fill("Another independent draft");
  await input.press("Enter");
  await expect(page.locator(".answer h2")).toHaveText("Theft");
  expect(requests[2]).toEqual({
    language: "en",
    query: "Another independent draft",
  });
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".incident-help")).toHaveCount(0);
  await expect(area).toHaveJSProperty("scrollTop", 0);
  await page.getByRole("button", { name: "New analysis" }).click();
  await expect(page.getByText("Try an example")).toBeVisible();
  await expect(input).toHaveValue("");
});

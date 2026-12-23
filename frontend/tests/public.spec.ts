import { test, expect } from "@playwright/test";
test("bidirectional map and drafts", async ({ page: p }) => {
  await p.goto("/app/law-map");
  await p.getByLabel("Section or keyword").fill("IPC 420");
  await p.getByText("Find mapping").click();
  await expect(p.locator("article")).toContainText("BNS Section 318(4)");
  await p.getByText("Act and section").click();
  await p.getByRole("button", { name: "Act, IPC" }).click();
  await p.getByRole("option", { name: "BNS", exact: true }).click();
  await p.getByRole("textbox").fill("318");
  await p.getByText("Find mapping").click();
  await expect(p.locator("article")).toContainText("IPC Section 420");
  await p.getByRole("textbox").fill("123456");
  await p.getByText("Find mapping").click();
  await expect(p.getByText("No matches found")).toBeVisible();
  await p.getByText("Quick search").click();
  await p.getByText("Find mapping").click();
  await p.getByText("Ask Law Tutor").last().click();
  await expect(p.locator("blockquote")).toContainText(
    "Explain BNS Section 318(4)",
  );
  expect(p.url()).not.toContain("318");
});
test("origin, allowlist and mock expired web cookie", async ({
  request,
  baseURL,
}) => {
  const unauthorized = await request.get("/api/v1/tutor/quiz/history");
  expect(unauthorized.status()).toBe(401);
  const login = await request.post("/api/v1/auth/login", {
    headers: { Origin: "https://example.com" },
    data: {},
  });
  expect(login.status()).toBe(403);
  const invalid = await request.post("/api/v1/offense/identify", {
    headers: { Origin: baseURL! },
    data: { query: "x" },
  });
  expect(invalid.status()).toBe(422);
  expect((await invalid.json()).detail[0]).not.toHaveProperty("input");
  expect((await request.get("/api/v1/docs")).status()).toBe(404);
  const stale = await request.get("/api/v1/auth/session", {
    headers: { cookie: "vakalat=invalid; __Host-vakalat=invalid" },
  });
  expect((await stale.json()).notice).toMatch(/expired/);
});
test("fixture · access and responsive layouts with text zoom", async ({
  page: p,
}, info) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/api/v1/auth/session", (r) =>
    r.fulfill({
      json: {
        access: true,
        user: {
          id: 1,
          email: "sample@example.org",
          full_name: "Fixture Student",
        },
      },
    }),
  );
  await p.route("**/api/v1/**/history", (r) => r.fulfill({ json: [] }));
  for (const path of [
    "/app",
    "/app/offense",
    "/app/tutor",
    "/app/law-map",
    "/app/account",
    "/app/quiz",
    "/app/irac",
    "/app/history",
    "/about",
    "/privacy",
    "/register",
    "/login",
    "/",
  ]) {
    await p.goto(path);
    await expect(p.locator("main h1")).toBeVisible();
    await p.waitForLoadState("networkidle");
    await expect(
      p.getByRole("button", { name: /Answer language/ }),
    ).toHaveCount(0);
    for (const w of [1280, 360]) {
      await p.setViewportSize({ width: w, height: 800 });
      await p.evaluate((width) => {
        document.documentElement.style.fontSize =
          width === 360 ? "120%" : "100%";
      }, w);
      await p.evaluate(() => document.fonts.ready);
      expect
        .soft(
          await p.evaluate(() => document.documentElement.scrollWidth),
          path + " " + w,
        )
        .toBeLessThanOrEqual(w);
      if (["/app", "/app/tutor", "/app/offense", "/app/irac"].includes(path))
        await p.screenshot({
          path: info.outputPath(path.split("/").pop() + String(w) + ".png"),
        });
    }
    if (path === "/app/tutor") {
      await p.getByRole("button", { name: "Open navigation" }).click();
      await expect(p.getByRole("dialog")).toBeVisible();
      await p.keyboard.press("Escape");
      await p.setViewportSize({ width: 360, height: 410 });
      await p.getByLabel("Ask Law Tutor").fill("Example question");
      await expect(p.getByLabel("Ask Law Tutor")).toBeInViewport();
    }
  }
  expect(errors).toEqual([]);
});
test("fixture · normalized mode, cancellation, retained draft, fallback sources", async ({
  page: p,
}) => {
  await p.route("**/api/v1/auth/session", (r) =>
    r.fulfill({
      json: { access: true, user: { full_name: "Fixture Student" } },
    }),
  );
  let calls = 0;
  await p.route("**/api/v1/tutor/explain", async (r) => {
    calls++;
    expect(r.request().postDataJSON().query).toBe("Explain theft \\points");
    if (calls === 1) await new Promise((resolve) => setTimeout(resolve, 1000));
    if (calls === 2)
      return r.fulfill({ status: 503, json: { detail: "Unavailable" } });
    return r.fulfill({
      json: {
        mode: "points",
        topic: "Theft",
        points: ["<b>Example</b>"],
        source_citations: ["A label only"],
      },
    });
  });
  await p.goto("/app/tutor");
  const q = p.getByLabel("Ask Law Tutor");
  await q.fill("Explain theft /summary \\points");
  const send = p.getByRole("button", { name: "Ask Tutor", exact: true });
  await send.click();
  await p.getByText("Cancel").click();
  await expect(q).toHaveValue(/Explain theft/);
  await send.click();
  await expect(p.locator("#request-error")).toContainText("Unavailable");
  await expect(q).toHaveValue(/Explain theft/);
  await send.click();
  await expect(p.locator(".turn")).toHaveCount(1);
  await expect(p.locator(".answer")).toContainText("<b>Example</b>");
  await expect(p.locator(".incident-sources")).toHaveCount(0);
  await p.getByRole("button", { name: /View sources/ }).click();
  await expect(p.locator(".incident-sources")).toContainText(
    "Only a source label",
  );
});

test("fixture · recording appends to the current draft and releases the microphone", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const audioTracks: MediaStreamTrack[] = [];
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const context = new AudioContext();
        const destination = context.createMediaStreamDestination();
        const tone = context.createOscillator();
        tone.connect(destination);
        tone.start();
        audioTracks.push(...destination.stream.getTracks());
        return destination.stream;
      },
    });
    Object.assign(window, {
      tracksStopped: () =>
        audioTracks.length > 0 &&
        audioTracks.every((t) => t.readyState === "ended"),
    });
  });
  let requests = 0;
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await p.route("**/api/v1/audio/transcribe", async (route) => {
    requests++;
    expect(route.request().postDataBuffer()?.length).toBeGreaterThan(200);
    await pending;
    await route.fulfill({
      json: { text: "मेरा बैग चोरी हो गया।", detected_language: "hi" },
    });
  });
  await p.route("**/api/v1/offense/identify*", async (route) => {
    requests++;
    await route.abort();
  });
  await p.goto("/app/offense");
  await p.waitForLoadState("networkidle");
  const mic = p.getByRole("button", { name: "Record audio" });
  const draft = p.getByLabel("What happened?");
  await draft.fill("Yesterday");
  await mic.click();
  await expect(p.getByRole("timer")).toContainText("0:01");
  await p.getByRole("button", { name: "Stop" }).click();
  await expect(p.getByText("Transcribing")).toBeVisible();
  await draft.fill("Yesterday morning");
  finish();
  await expect(draft).toHaveValue("Yesterday morning मेरा बैग चोरी हो गया।");
  const stopped = () =>
    p.evaluate(() =>
      (window as unknown as { tracksStopped: () => boolean }).tracksStopped(),
    );
  expect(await stopped()).toBe(true);
  await mic.click();
  await p.getByRole("button", { name: "Cancel" }).click();
  expect(await stopped()).toBe(true);
  await expect(draft).toHaveValue("Yesterday morning मेरा बैग चोरी हो गया।");
  expect(requests).toBe(1);

  await p.route("**/api/v1/auth/session", (r) =>
    r.fulfill({
      json: { access: true, user: { full_name: "Fixture Student" } },
    }),
  );
  await p.goto("/app/tutor");
  const question = p.getByLabel("Ask Law Tutor");
  await question.fill("Explain");
  await p.getByRole("button", { name: "Dictate question" }).click();
  await expect(p.getByRole("timer")).toContainText("0:01");
  await p.getByRole("button", { name: "Stop" }).click();
  await expect(p.locator(".tutor-audio")).toContainText("KB");
  await expect(p.locator("audio")).toHaveCount(0);
  expect(requests).toBe(1);
  await p.getByRole("button", { name: "Transcribe to editable text" }).click();
  await expect(question).toHaveValue("Explain मेरा बैग चोरी हो गया।");
  expect(await stopped()).toBe(true);
  expect(requests).toBe(2);
});
test("fixture · false, unknown and missing evidence stay distinct", async ({
  page: p,
}) => {
  await p.route("**/api/v1/offense/identify", (r) =>
    r.fulfill({
      json: {
        primary_act: "Test Act",
        primary_offense: "Fixture incident",
        plain_explanation: "Test only",
        sections: [
          {
            section_number: "1",
            section_title: "Example",
            is_bailable: false,
            is_cognizable: null,
            punishment: "Sample",
          },
        ],
      },
    }),
  );
  await p.goto("/app/offense");
  await p.waitForLoadState("networkidle");
  await p.getByText("Bag theft").click();
  await p.getByRole("button", { name: "Analyse incident" }).click();
  await expect(p.locator(".answer")).toContainText("Bailable — No");
  await expect(p.locator(".answer")).toContainText("Cognizable — Unknown");
  await expect(p.locator(".answer")).toContainText("No sources were returned");
});

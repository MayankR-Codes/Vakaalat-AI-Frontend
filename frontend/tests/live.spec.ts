import { test, expect, type Page } from "@playwright/test";
import { cookie, wrap } from "../src/lib/web-session";
import { randomUUID } from "node:crypto";

test.skip(
  !process.env.LIVE_AI,
  "Requires the local API, test activation and real providers",
);
const slow = { timeout: 75000 };
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const profile = () => ({
  email: "pw-" + randomUUID() + "@example.org",
  password: "Aa1!" + randomUUID(),
  full_name: "Test Reader",
});

// Local AI tests use synthetic addresses. Simulate the email provider approval
// with the local test server's WEB_SESSION_KEY, never a production credential.
async function approveTestEmail(page: Page, email: string) {
  const url = process.env.WEB_URL || "http://127.0.0.1:3000";
  if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname))
    throw new Error("Use a local test server for LIVE_AI.");
  await page.context().addCookies([
    {
      name: cookie + "-signup",
      value: wrap(String(Date.now() + 600000), "signup:" + email),
      httpOnly: true,
      url,
    },
  ]);
}

async function account(page: Page) {
  const user = profile();
  const req = page.context().request;
  const headers = { Origin: process.env.WEB_URL || "http://127.0.0.1:3000" };
  await approveTestEmail(page, user.email);
  const result = await req.post("/api/v1/auth/register", {
    headers,
    data: { ...user, confirm_password: user.password },
  });
  expect(result.status()).toBe(201);
  expect(await result.json()).not.toHaveProperty("access_token");
  expect(
    (
      await req.post("/api/v1/auth/subscribe", {
        headers,
        data: { plan: "monthly" },
      })
    ).status(),
  ).toBe(200);
}
async function uploadSample(page: Page) {
  const sample = await page.context().newPage();
  await sample.setContent(
    '<div style="padding:45px;width:730px;font:34px/1.6 Segoe Print,cursive;color:#122750">Taking a bag without consent with dishonest intent is theft. Under section 304 of the BNS, suddenly grabbing a bag from someone to steal it is snatching.</div>',
  );
  const buffer = await sample.locator("div").screenshot();
  await sample.close();
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "answer.png", mimeType: "image/png", buffer });
}
test("register, access, activation, tutor, sources, modes, sign out and login", async ({
  page: p,
}, info) => {
  const user = profile();
  await p.goto("/");
  await p.waitForLoadState("networkidle");
  await p.getByText("Open Law Tutor", { exact: true }).click();
  await p.getByText("Create account", { exact: true }).click();
  await p.getByLabel("Full name").fill(user.full_name);
  await p.getByLabel("Email", { exact: true }).fill(user.email);
  await p.route("**/auth/send-code", (route) =>
    route.fulfill({ json: { ok: true } }),
  );
  await p.route("**/auth/check-code", async (route) => {
    await approveTestEmail(p, user.email);
    await route.fulfill({ json: { ok: true } });
  });
  await button(p, "Send code").click();
  await p.getByLabel("Verification code").fill("012345");
  await button(p, "Verify email").click();
  await p.getByLabel("Password", { exact: true }).fill(user.password);
  await p.getByLabel("Confirm password", { exact: true }).fill(user.password);
  await button(p, "Create account").click();
  await expect(p.getByText("Tutor access required")).toBeVisible();
  await p.getByText("Check access", { exact: true }).click();
  await button(p, "Activate test access").click();
  await expect(p.getByText(/Active · monthly/)).toBeVisible();
  await p.locator(".sidenav").getByText("Law Tutor").click();
  const q = p.getByLabel("Ask Law Tutor");
  await expect(q).toHaveValue("What replaced IPC Section 420?");
  await q.fill("What replaced IPC Section 420? /summary");
  await button(p, "Ask Tutor").click();
  await expect(p.getByRole("button", { name: /View sources/ })).toBeVisible(
    slow,
  );
  await expect(p.locator(".turn")).toContainText("318");
  await p.screenshot({ path: info.outputPath("tutor.png") });
  await p
    .getByText(/View sources/)
    .first()
    .click();
  await expect(
    p.locator(".incident-sources details[open] blockquote").first(),
  ).toBeVisible();
  await p.keyboard.press("Escape");
  await button(p, "Show study points").click();
  await expect(p.locator(".turn").last().locator("li").first()).toBeVisible(
    slow,
  );
  await q.fill("What is snatching under BNS 304?");
  await p.getByRole("button", { name: /Study mode/ }).click();
  await p.getByRole("option", { name: "Summary" }).click();
  await button(p, "Ask Tutor").click();
  await expect(p.locator(".turn").last()).toContainText(
    "Law Tutor · Summary",
    slow,
  );
  await q.fill("How do I make pancakes for breakfast?");
  await button(p, "Ask Tutor").click();
  await expect(p.getByText("Ask another question")).toBeVisible(slow);
  await p.locator(".sidenav").getByText("Account").click();
  await button(p, "Sign out").click();
  await expect(p).toHaveURL(/\/$/);
  await p.goto("/login?next=/app/history");
  await p.getByLabel("Email", { exact: true }).fill(user.email);
  await p.getByLabel("Password", { exact: true }).fill(user.password);
  await button(p, "Sign in").click();
  await p.getByRole("button", { name: "Law Tutor", exact: true }).click();
  await expect(p.locator(".history")).toContainText(
    "What is snatching under BNS 304?",
  );
});
test("incident, microphone fallback and transcript review", async ({
  page: p,
}, info) => {
  await p.goto("/app/offense");
  await p.waitForLoadState("networkidle");
  await p.screenshot({ path: info.outputPath("offense.png") });
  await button(p, "Bag theft").click();
  await button(p, "Analyse incident").click();
  const viewSources = p.getByRole("button", { name: /View sources/ });
  await expect(viewSources).toBeVisible(slow);
  await viewSources.click();
  await expect(p.locator(".incident-sources")).toBeVisible();
  await button(p, "Close source panel").click();
  await expect(p.locator(".answer audio")).toHaveCount(0);
  await p.context().clearPermissions();
  await button(p, "Record audio").click();
  await expect(
    p.getByText(/Microphone (unavailable|access denied)/),
  ).toBeVisible();
  const speech = await p.request.post("/api/v1/audio/synthesize", {
    headers: { Origin: process.env.WEB_URL || "http://127.0.0.1:3000" },
    data: {
      text: "A thief snatched my school bag while I was waiting for the bus yesterday. I want to understand which law applies.",
      language: "en",
    },
  });
  expect(speech.ok()).toBeTruthy();
  await p.getByLabel("What happened?").fill("");
  await p.locator('input[type="file"]').setInputFiles({
    name: "incident.mp3",
    mimeType: "audio/mpeg",
    buffer: await speech.body(),
  });
  await expect(p.getByLabel("What happened?")).toHaveValue(/bag/i, slow);
  await button(p, "Analyse incident").click();
  await expect(viewSources).toBeVisible(slow);
  await expect(p.locator(".incident-sources")).toHaveCount(0);
});
test("single file, typed quiz, partial denominator and history", async ({
  page: p,
}, info) => {
  await account(p);
  await p.goto("/app/quiz");
  await button(p, "BNS Section 304").click();
  await button(p, "Generate quiz").click();
  await expect(p.getByText(/5 questions · 50 marks/)).toBeVisible(slow);
  await p
    .getByLabel("Your answer")
    .fill(
      "A bag snatched from another person is theft by sudden grabbing under Section 304 BNS.",
    );
  await button(p, "Next").click();
  await p
    .getByLabel("Your answer")
    .fill(
      "A dishonest intent to take movable property without consent is relevant.",
    );
  await button(p, "Previous").click();
  await expect(p.getByLabel("Your answer")).toHaveValue(/bag snatched/);
  await p.getByText("Use audio or a handwritten image").click();
  await uploadSample(p);
  await button(p, "Grade this file separately").click();
  await expect(p.getByText("Single-question feedback")).toBeVisible(slow);
  await expect(p.locator(".score")).toContainText("/ 10");
  await button(p, "Review").click();
  await expect(button(p, "Submit for grading")).toBeDisabled();
  await p.getByRole("checkbox").check();
  await button(p, "Submit for grading").click();
  await expect(p.locator(".score").first()).toContainText("/ 20", slow);
  await p.getByText("Model answer", { exact: true }).first().click();
  await p.goto("/app/history");
  await expect(p.locator(".history")).toContainText("/ 10");
  await expect(p.locator(".history")).toContainText("/ 20");
  await p.screenshot({ path: info.outputPath("history.png") });
  await p.getByText("Practice this topic again").first().click();
  await expect(p.getByLabel("Quiz topic")).toHaveValue("BNS Section 304");
});
test("IRAC typed and image", async ({ page: p }, info) => {
  await account(p);
  await p.goto("/app/irac");
  const question =
    "A suddenly grabs B’s bag and runs away with it. Discuss the offence under BNS.";
  await p.getByLabel("Legal question").fill(question);
  await p
    .getByLabel("Your answer")
    .fill(
      "The issue is snatching. Section 304 BNS requires sudden or forcible theft. A grabbed the bag and ran, indicating theft. A likely committed snatching.",
    );
  await button(p, "Get feedback").click();
  await expect(p.locator(".rubric")).toHaveCount(4, slow);
  await expect(p.locator(".score")).toContainText("/ 10");
  await expect(p.locator(".answer")).not.toContainText(
    /(?:Sec(?:tion)?\.?\s+302|BNS 302)/i,
  );
  await expect(p.locator(".answer")).toContainText("304");
  await p.getByRole("button", { name: /View sources/ }).click();
  await expect(
    p.getByLabel("Source passages").locator("blockquote").first(),
  ).toContainText("304. (1) Theft is snatching");
  await p.keyboard.press("Escape");
  await p.screenshot({ path: info.outputPath("irac.png") });
  await button(p, "Try the same question again").click();
  await expect(p.getByLabel("Legal question")).toHaveValue(question);
  await p.getByRole("button", { name: /Answer format/ }).click();
  await p.getByRole("option", { name: "Handwritten image" }).click();
  await uploadSample(p);
  await button(p, "Get feedback").click();
  await expect(p.getByText("Extracted text")).toBeVisible(slow);
  await expect(p.locator(".rubric")).toHaveCount(4);
});

test("complete 50 mark attempt and topic transfer", async ({ page: p }) => {
  test.setTimeout(300000);
  await account(p);
  await p.goto("/app/tutor");
  await p.getByLabel("Ask Law Tutor").fill("Explain BNS Section 304 /summary");
  await button(p, "Ask Tutor").click();
  await expect(p.locator(".turn")).toContainText("Law Tutor · Summary", slow);
  await p.getByText("Practice this topic").click();
  await expect(p.getByLabel("Quiz topic")).toHaveValue(
    "Explain BNS Section 304",
  );
  await button(p, "Generate quiz").click();
  await expect(p.getByText(/5 questions · 50 marks/)).toBeVisible(slow);
  for (let index = 0; index < 5; index++) {
    await p
      .getByLabel("Your answer")
      .fill(
        "BNS 304 covers sudden or forcible grabbing of movable property with intent to commit theft. Without that intent it would not amount to snatching.",
      );
    await button(p, index === 4 ? "Review answers" : "Next").click();
  }
  await expect(
    p.getByText("5 typed answers · 50 marks available"),
  ).toBeVisible();
  await button(p, "Submit for grading").click();
  await expect(p.locator(".score").first()).toContainText("/ 50", {
    timeout: 200000,
  });
  await expect(p.locator(".answer")).toHaveCount(5);
});
test("IRAC audio extraction", async ({ page: p }) => {
  await account(p);
  const speech = await p.request.post("/api/v1/audio/synthesize", {
    headers: { Origin: process.env.WEB_URL || "http://127.0.0.1:3000" },
    data: {
      text: "The issue is snatching. Taking the purse without consent by suddenly grabbing it is covered by Section 304 of the BNS.",
      language: "en",
    },
  });
  expect(speech.ok()).toBeTruthy();
  await p.goto("/app/irac");
  await p
    .getByLabel("Legal question")
    .fill(
      "A suddenly grabs a purse from a passenger and runs away with it. What offence might this be?",
    );
  await p.getByRole("button", { name: /Answer format/ }).click();
  await p.getByRole("option", { name: "Audio" }).click();
  await p.locator('input[type="file"]').setInputFiles({
    name: "answer.mp3",
    mimeType: "audio/mpeg",
    buffer: await speech.body(),
  });
  await button(p, "Get feedback").click();
  await expect(p.getByText("Extracted text")).toBeVisible(slow);
  await expect(p.locator(".rubric")).toHaveCount(4);
});

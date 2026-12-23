import { expect, test } from "@playwright/test";

test("History merges all four tools and keeps IRAC feedback per account", async ({
  page,
}, info) => {
  let id = 7;
  await page.route("**/api/v1/auth/session", (route) =>
    route.fulfill({
      json: { user: { id, full_name: "Test Reader" }, access: true },
    }),
  );
  await page.route("**/api/v1/offense/history", (route) =>
    route.fulfill({
      json: [
        {
          id: 1,
          query: "Someone took my bag at the bus stop.",
          created_at: "2025-02-01T09:00:00Z",
          response: {
            primary_offense: "Bag theft",
            plain_explanation: "Incident explanation",
            sections: [
              {
                section_number: "12",
                section_title: "Example section",
                is_bailable: false,
                is_cognizable: true,
                punishment: "Example penalty",
              },
            ],
          },
        },
      ],
    }),
  );
  await page.route("**/api/v1/tutor/history", (route) =>
    route.fulfill({
      json: [
        {
          id: 1,
          query: "Explain the elements of a contract \\summary",
          created_at: "2025-02-02T09:00:00Z",
          response: {
            mode: "summary",
            topic: "Contract elements",
            summary: "Tutor response",
            full_explanation: "Detailed explanation",
            keywords: ["Consent", "Acceptance"],
            old_law_equivalent: "Former reference",
          },
        },
      ],
    }),
  );
  await page.route("**/api/v1/tutor/quiz/history", (route) =>
    route.fulfill({
      json: [
        {
          attempt_id: 1,
          session_id: 9,
          topic: "Criminal conspiracy",
          total_score: 16,
          max_score: 20,
          percentage: 80,
          created_at: "2025-02-03T09:00:00Z",
        },
      ],
    }),
  );
  await page.route("**/api/v1/tutor/irac-coach", (route) =>
    route.fulfill({
      json: {
        question_number: 1,
        input_mode: "text",
        extracted_answer: "My practice answer",
        feedback: "Explain the rule in more detail.",
        score: 7,
        max_marks: 10,
        model_answer: "Sample solution",
      },
    }),
  );
  await page.goto("/app/irac");
  await page
    .getByLabel("Legal question")
    .fill("What is the issue in this case?");
  await page.getByLabel("Your answer").fill("My practice answer");
  const sent = page.waitForRequest("**/api/v1/tutor/irac-coach");
  await page.getByRole("button", { name: "Get feedback" }).click();
  expect((await sent).postDataJSON()).not.toHaveProperty("language");
  await expect(
    page.getByText("Explain the rule in more detail."),
  ).toBeVisible();
  await page.getByRole("link", { name: "History", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/history$/);
  const summaries = page.locator(".history .search-record > summary");
  await expect(summaries).toHaveText([
    /IRAC Coach.*7 \/ 10/,
    /Quiz Studio.*16 \/ 20/,
    /Law Tutor/,
    /Offense Identifier/,
  ]);
  await expect(summaries.nth(2)).not.toContainText("\\summary");
  await page.screenshot({ path: info.outputPath("history-desktop.png") });
  await page.setViewportSize({ width: 375, height: 810 });
  await page.screenshot({ path: info.outputPath("history-phone.png") });
  const filter = (name: string) =>
    page
      .getByRole("group", { name: "Filter history" })
      .getByRole("button", { name, exact: true })
      .click();
  for (const [name, content] of [
    ["Offense Identifier", "Incident explanation"],
    ["Law Tutor", "Tutor response"],
    ["IRAC Coach", "My practice answer"],
    ["Quiz Studio", "80%"],
  ]) {
    await filter(name);
    await expect(summaries).toHaveCount(1);
    await summaries.click();
    await expect(page.locator(".search-record[open]")).toContainText(content);
    const record = page.locator(".search-record[open]");
    if (name === "Law Tutor") {
      await expect(record).toContainText("Detailed explanation");
      await expect(record).toContainText("Former reference");
      await expect(record).toContainText("Acceptance");
    }
    if (name === "Offense Identifier")
      await expect(record).toContainText("Bailable — No");
    if (name === "IRAC Coach")
      await expect(record.getByText("Sample solution")).toBeVisible();
    if (name === "Quiz Studio")
      await expect(record).toContainText("Only the score is available");
    await expect(record.locator("audio")).toHaveCount(0);
    expect(
      await page
        .locator("main")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBe(0);
  }
  await page.getByText("Practice this topic again").click();
  await expect(page.getByLabel("Quiz topic")).toHaveValue(
    "Criminal conspiracy",
  );
  id = 8;
  await page.goto("/app/quiz/history");
  await expect(page).toHaveURL(/\/app\/history$/);
  await filter("IRAC Coach");
  await expect(page.getByText("No IRAC Coach activity yet.")).toBeVisible();
  id = 7;
  await page.reload();
  await filter("IRAC Coach");
  await summaries.click();
  await expect(
    page.getByText("Explain the rule in more detail."),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("Remove from this browser").click();
  await expect(summaries).toHaveCount(0);
  await page.reload();
  await filter("IRAC Coach");
  await expect(page.getByText("No IRAC Coach activity yet.")).toBeVisible();
});

test("History keeps available records, retries failures and loads older searches", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/session", (r) =>
    r.fulfill({
      json: { user: { id: 12, full_name: "Test Reader" }, access: true },
    }),
  );
  let retry = false;
  await page.route("**/api/v1/tutor/history", (r) =>
    retry
      ? r.fulfill({ json: [] })
      : r.fulfill({ status: 503, json: { detail: "Unavailable" } }),
  );
  await page.route("**/api/v1/tutor/quiz/history", (r) =>
    r.fulfill({ json: [] }),
  );
  await page.route("**/api/v1/offense/history*", (r) => {
    const older =
      new URL(r.request().url()).searchParams.get("before_id") === "2";
    const list = Array.from({ length: older ? 1 : 20 }, (_, i) => {
      const id = older ? 1 : 21 - i;
      return {
        id,
        query: "Search number " + id,
        created_at: new Date(Date.UTC(2025, 1, id)).toISOString(),
        response: {},
      };
    });
    return r.fulfill({ json: list });
  });
  await page.goto("/app/history");
  await expect(page.getByText("Search number 21")).toBeVisible();
  await expect(page.getByText(/Couldn’t load Law Tutor history/)).toBeVisible();
  retry = true;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText(/Couldn’t load Law Tutor history/)).toHaveCount(
    0,
  );
  const more = page.getByRole("button", { name: "Show more" });
  await more.click();
  await more.click();
  await expect(
    page.getByText("Search number 1", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".search-record")).toHaveCount(21);
  await expect(more).toHaveCount(0);
});

test("History shows full submitted and model answers for file and typed quiz attempts", async ({
  page,
}, info) => {
  let userId = 45;
  await page.route("**/api/v1/auth/session", (r) =>
    r.fulfill({
      json: { user: { id: userId, full_name: "Sample Reader" }, access: true },
    }),
  );
  await page.route("**/api/v1/offense/history", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/v1/tutor/history", (r) => r.fulfill({ json: [] }));
  const quiz = {
    session_id: 15,
    topic: "Contracts",
    act_name: "Example Act",
    total_max_marks: 20,
    questions: ["What is an offer?", "What is acceptance?"].map(
      (question_text, i) => ({
        question_number: i + 1,
        question_type: "short_answer",
        question_text,
        max_marks: 10,
      }),
    ),
  };
  const grade = {
    question_number: 1,
    input_mode: "audio",
    score: 8,
    max_marks: 10,
    feedback: "Offer feedback",
    model_answer: "Offer model answer",
    extracted_answer: "The transcribed answer",
  };
  const typed = {
    ...grade,
    question_number: 2,
    input_mode: "text",
    feedback: "Acceptance feedback",
    model_answer: "Acceptance model answer",
    extracted_answer: "My typed answer",
  };
  const score = {
    session_id: 15,
    topic: "Contracts",
    attempt_id: 74,
    total_score: 8,
    max_score: 10,
    percentage: 80,
    created_at: "2026-01-01T09:00:00Z",
  };
  await page.route("**/api/v1/tutor/quiz/generate", (r) =>
    r.fulfill({ json: quiz }),
  );
  await page.route("**/api/v1/tutor/quiz/grade-file", (r) =>
    r.fulfill({ json: grade }),
  );
  await page.route("**/api/v1/tutor/quiz/grade", (r) =>
    r.fulfill({ json: { ...score, results: [typed] } }),
  );
  await page.route("**/api/v1/tutor/quiz/history", (r) =>
    r.fulfill({
      json: [
        score,
        { ...score, attempt_id: 73, created_at: "2026-01-01T08:00:00Z" },
      ],
    }),
  );
  await page.goto("/app/quiz");
  await page.getByLabel("Quiz topic").fill(quiz.topic);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Generate quiz");
  await page.locator(".quiz-attachment summary").click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({
      name: "example.wav",
      mimeType: "audio/wav",
      buffer: Buffer.from("sample"),
    });
  await expect(page.getByText("example.wav", { exact: false })).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  await click("Grade this file separately");
  await expect(page.getByText("Offer feedback")).toBeVisible();
  await click("Next");
  await page.getByLabel("Your answer").fill(typed.extracted_answer);
  await click("Review answers");
  await page.getByRole("checkbox").check();
  await click("Submit for grading");
  await expect(page.getByText("Acceptance feedback")).toBeVisible();
  await page.goto("/app/history");
  await page.setViewportSize({ width: 390, height: 844 });
  const records = page.locator(".search-record");
  await expect(records).toHaveCount(2);
  for (const [index, answer] of [typed, grade].entries()) {
    const row = records.nth(index);
    await row.locator("> summary").click();
    await expect(
      row.getByText(quiz.questions[answer.question_number - 1].question_text),
    ).toBeVisible();
    await expect(row).toContainText(answer.extracted_answer);
    await expect(row.getByText(answer.feedback)).toBeVisible();
    await expect(row.getByText(answer.model_answer)).toBeVisible();
    if (!index)
      await page.screenshot({ path: info.outputPath("quiz-answer.png") });
  }
  userId = 46;
  await page.reload();
  await records.first().locator("> summary").click();
  await expect(records.first()).toContainText("Only the score is available");
  await expect(page.getByText("Acceptance feedback")).toHaveCount(0);
});

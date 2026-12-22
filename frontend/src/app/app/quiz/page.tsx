"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, History } from "lucide-react";
import { api, upload } from "@/lib/api";
import type { Grade, Language, Quiz, Results } from "@/lib/types";
import { PageTitle } from "@/components/navigation";
import { Gate, Status, useTask, useSession } from "@/components/session";
import { LanguageSelect } from "@/components/controls";
import { Button } from "@/components/ui/button";
import { Attachment } from "@/components/attachment";
import { Feedback } from "@/components/feedback";

function scrollToQuizTop() {
  document.getElementById("main")?.scrollTo({ top: 0 });
  window.scrollTo({ top: 0 });
}

function Practice({ quiz, restart }: { quiz: Quiz; restart: () => void }) {
  const [index, go] = useState(0),
    [answers, set] = useState<Record<number, string>>({});
  const [files, attach] = useState<Record<number, File | undefined>>({});
  const [single, save] = useState<Record<number, Grade>>({});
  const [confirm, check] = useState(false),
    [results, finish] = useState<Results>();
  const task = useTask();
  const { questions, session_id } = quiz;
  const review = index === questions.length;
  const item = questions[index],
    n = item?.question_number;
  const batch = questions.filter((x) => answers[x.question_number]?.trim());
  const max = batch.reduce((a, b) => a + b.max_marks, 0);
  const partial = batch.length < questions.length;
  const invalid = batch.some((x) => answers[x.question_number].length > 5000);
  function write(value: string) {
    set({ ...answers, [n]: value });
    check(false);
  }
  function jump(i: number) {
    go(i);
    task.setError(undefined);
    scrollToQuizTop();
  }
  function submit() {
    if (results || !batch.length || (partial && !confirm) || invalid) return;
    task.run(
      "Grading your answers",
      (s) =>
        api(
          "tutor/quiz/grade",
          {
            session_id,
            answers: batch.map((q) => ({
              question_number: q.question_number,
              answer_text: answers[q.question_number].trim(),
            })),
          },
          s,
        ),
      (r) => {
        finish(r);
        scrollToQuizTop();
      },
    );
  }
  function gradeFile() {
    const file = files[n];
    if (!file || single[n]) return;
    task.run(
      "Grading one answer",
      (s) =>
        api(
          "tutor/quiz/grade-file",
          upload(file, { session_id, question_number: n }),
          s,
        ),
      (g) => {
        save({ ...single, [n]: g });
        attach({ ...files, [n]: undefined });
      },
    );
  }
  const busy = !!task.busy;
  if (results)
    return (
      <div className="flow">
        <div className="paper flow">
          <small>
            Attempt {results.attempt_id} · Session {session_id}
          </small>
          <h2>{quiz.topic}</h2>
          <div className="score">
            {results.total_score} / {results.max_score} · {results.percentage}%
          </div>
          <p>
            {results.results.length} answers graded together. Separate file
            attempts are excluded.
          </p>
          <Button onClick={restart}>Start another quiz</Button>
        </div>
        {results.results.map((g) => (
          <section className="flow" key={g.question_number}>
            <h3>
              {
                questions.find((x) => x.question_number === g.question_number)
                  ?.question_text
              }
            </h3>
            <details>
              <summary>Your answer</summary>
              <p className="whitespace-pre-wrap">{g.extracted_answer}</p>
            </details>
            <Feedback grade={g} title={"Question " + g.question_number} />
          </section>
        ))}
      </div>
    );
  return (
    <section className="flow">
      <div>
        <small>
          Session {session_id} · {quiz.act_name} · {questions.length} questions
          · {quiz.total_max_marks} marks
        </small>
        <h2>{quiz.topic}</h2>
      </div>
      <nav aria-label="Quiz steps" className="row steps">
        {questions.map((q, i) => (
          <button
            key={i}
            disabled={busy}
            className="chip"
            aria-label={
              "Question " +
              q.question_number +
              (answers[q.question_number]?.trim()
                ? ", answered"
                : ", unanswered")
            }
            aria-current={i === index ? "step" : undefined}
            onClick={() => jump(i)}
          >
            {q.question_number}
            {answers[q.question_number]?.trim() ? " ✓" : ""}
          </button>
        ))}
        <Button
          variant={review ? "default" : "outline"}
          size="sm"
          disabled={busy}
          onClick={() => jump(questions.length)}
        >
          Review
        </Button>
        <small>
          {batch.length} of {questions.length} typed answers
        </small>
      </nav>
      <progress
        aria-label="Typed quiz progress"
        value={batch.length}
        max={questions.length}
      />
      {review ? (
        <div className="paper flow">
          <h2>Review answers</h2>
          {questions.map((q, i) => (
            <button
              key={i}
              className="review-row between"
              disabled={busy}
              onClick={() => jump(i)}
            >
              <span>
                {q.question_number}. {q.question_text}
              </span>
              <b>
                {answers[q.question_number]?.trim() ? "Answered" : "Unanswered"}
                {single[q.question_number] ? " · File graded separately" : ""}
              </b>
            </button>
          ))}
          <p>
            {batch.length} typed answers · {max} marks available
          </p>
          {invalid && (
            <p role="alert">
              Shorten any answer over 5,000 characters before submitting.
            </p>
          )}
          {partial && batch.length > 0 && (
            <label className="check">
              <input
                type="checkbox"
                checked={confirm}
                onChange={(e) => check(e.target.checked)}
              />
              Grade only the {batch.length} answered questions out of {max}{" "}
              marks.
            </label>
          )}
          <Status task={task} />
          <div className="row between">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => jump(index - 1)}
            >
              <ArrowLeft />
              Previous
            </Button>
            <Button
              disabled={
                busy || !batch.length || invalid || (partial && !confirm)
              }
              onClick={submit}
            >
              Submit for grading
            </Button>
          </div>
        </div>
      ) : (
        <div className="flow" key={index}>
          <div className="paper flow">
            <small>
              Question {n} · {item.question_type.replaceAll("_", " ")} ·{" "}
              {item.max_marks} marks
            </small>
            <h3>{item.question_text}</h3>
            <label>
              Your answer
              <textarea
                rows={5}
                maxLength={5000}
                placeholder="Write your answer…"
                value={answers[n] || ""}
                onChange={(e) => write(e.target.value)}
              />
              <small>{answers[n]?.length || 0} / 5,000</small>
            </label>
            {!single[n] && (
              <details className="extra">
                <summary>Use audio or a handwritten image</summary>
                <Attachment
                  kind="both"
                  file={files[n]}
                  setFile={(file) => attach({ ...files, [n]: file })}
                  onText={(t) =>
                    write([answers[n], t].filter(Boolean).join(" "))
                  }
                  disabled={busy}
                />
                <p className="muted">
                  File grading saves a separate single-question attempt.
                  Transcribe audio into your text answer to include it in the
                  combined grade instead.
                </p>
                {files[n] && (
                  <Button variant="outline" disabled={busy} onClick={gradeFile}>
                    Grade this file separately
                  </Button>
                )}
              </details>
            )}
            <Status task={task} />
            <div className="row between">
              <Button
                variant="outline"
                disabled={busy || index === 0}
                onClick={() => jump(index - 1)}
              >
                <ArrowLeft />
                Previous
              </Button>
              <Button disabled={busy} onClick={() => jump(index + 1)}>
                {index === questions.length - 1 ? "Review answers" : "Next"}
                <ArrowRight />
              </Button>
            </div>
          </div>
          {single[n] && (
            <Feedback title="Single-question feedback" grade={single[n]} />
          )}
        </div>
      )}
      {task.error?.status === 404 && (
        <Button onClick={restart}>Start a new quiz</Button>
      )}
    </section>
  );
}
function Studio() {
  const { draft, prefill } = useSession();
  const [topic, set] = useState(() => draft("/app/quiz")),
    [lang, language] = useState<Language>("en"),
    [quiz, show] = useState<Quiz>();
  const task = useTask();
  if (quiz)
    return (
      <Practice
        quiz={quiz}
        restart={() => {
          show(undefined);
          scrollToQuizTop();
        }}
      />
    );
  return (
    <form
      className="paper flow"
      onSubmit={(e) => {
        e.preventDefault();
        task.run(
          "Preparing your questions",
          (s) =>
            api(
              "tutor/quiz/generate",
              { topic: topic.trim(), language: lang },
              s,
            ),
          (r) => {
            if (!r.questions.length)
              throw Error("No questions returned. Try a more specific topic.");
            show(r);
            prefill("/app/quiz", "");
          },
        );
      }}
    >
      <label>
        Quiz topic
        <textarea
          rows={3}
          minLength={3}
          maxLength={500}
          required
          value={topic}
          placeholder="For example, cheating under BNS Section 318"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="row">
        {["BNS Section 304", "Criminal conspiracy", "FIR under BNSS"].map(
          (t) => (
            <button
              key={t}
              className="chip"
              type="button"
              onClick={() => set(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      <p className="muted">
        Your topic, generated questions and graded answers will be saved to your
        account.
      </p>
      <Status task={task} />
      <div className="row between">
        <LanguageSelect value={lang} onChange={language} />
        <Button type="submit" disabled={!!task.busy || topic.trim().length < 3}>
          Generate quiz <ArrowRight />
        </Button>
      </div>
    </form>
  );
}
export default function Page() {
  return (
    <>
      <PageTitle
        title="Quiz Studio"
        desc="Practise exam questions on an Act, topic or section."
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/app/quiz/history">
            <History />
            Quiz history
          </Link>
        </Button>
      </PageTitle>
      <Gate>
        <Studio />
      </Gate>
    </>
  );
}

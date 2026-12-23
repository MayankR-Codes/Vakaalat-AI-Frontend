"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardList,
  History,
  Paperclip,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { api, upload } from "@/lib/api";
import { saveQuizAnswers } from "@/lib/answer-history";
import type { Grade, Quiz, Results } from "@/lib/types";
import { PageTitle } from "@/components/navigation";
import { Gate, Status, useTask, useSession } from "@/components/session";
import "./quiz.css";
import { Button } from "@/components/ui/button";
import { Attachment } from "@/components/attachment";
import { Feedback } from "@/components/feedback";

function HistoryLink() {
  return (
    <Button asChild variant="outline" size="sm" className="quiz-history">
      <Link href="/app/history">
        <History />
        History
      </Link>
    </Button>
  );
}

function StudioTitle() {
  return (
    <PageTitle
      title="Quiz Studio"
      desc="Practise five exam questions on an Act, topic or section."
    >
      <HistoryLink />
    </PageTitle>
  );
}

function scrollToQuizTop() {
  document.getElementById("main")?.scrollTo({ top: 0 });
  window.scrollTo({ top: 0 });
}

function Practice({ quiz, restart }: { quiz: Quiz; restart: () => void }) {
  const { profile } = useSession();
  const [saveFailed, setSaveFailed] = useState(false);
  function remember(grades: Grade[], attemptId?: number) {
    if (!profile?.user) return;
    saveQuizAnswers(profile.user.id, quiz, grades, attemptId).catch(() =>
      setSaveFailed(true),
    );
  }
  const warning = saveFailed && (
    <p role="status" className="notice">
      Couldn’t save the full answers in this browser. Copy the feedback before
      leaving.
    </p>
  );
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
        remember(r.results, r.attempt_id);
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
        remember([g]);
        save({ ...single, [n]: g });
        attach({ ...files, [n]: undefined });
      },
    );
  }
  const busy = !!task.busy;
  if (results)
    return (
      <div className="quiz-results">
        {warning}
        <div className="paper quiz-score">
          <div
            className="quiz-ring"
            style={{
              backgroundImage: `conic-gradient(var(--teal) ${results.percentage}%, var(--soft) 0)`,
            }}
          >
            <strong>{results.percentage}%</strong>
          </div>
          <div>
            <small>
              Attempt {results.attempt_id} · Session {session_id}
            </small>
            <h2>{quiz.topic}</h2>
            <span className="score">
              {results.total_score} / {results.max_score}
            </span>{" "}
            marks
          </div>
          <Button onClick={restart}>
            <RotateCcw /> Start another quiz
          </Button>
        </div>
        <p className="muted">
          {results.results.length}{" "}
          {results.results.length === 1 ? "typed answer" : "typed answers"}{" "}
          graded. Separate file attempts are excluded.
        </p>
        {results.results.map((g) => (
          <section className="quiz-feedback paper" key={g.question_number}>
            <h3>
              {
                questions.find((x) => x.question_number === g.question_number)
                  ?.question_text
              }
            </h3>
            <details>
              <summary>
                Your answer <ChevronDown size={18} />
              </summary>
              <p className="whitespace-pre-wrap">{g.extracted_answer}</p>
            </details>
            <Feedback grade={g} title={"Question " + g.question_number} />
          </section>
        ))}
      </div>
    );
  return (
    <section className="quiz-practice">
      {warning}
      {!review && (
        <>
          <div className="quiz-topic">
            <h2>{quiz.topic}</h2>
            <small>
              {quiz.act_name} · {questions.length} questions ·{" "}
              {quiz.total_max_marks} marks
            </small>
          </div>
          <nav aria-label="Quiz steps" className="quiz-steps">
            <div className="quiz-numbers">
              {questions.map((q, i) => (
                <button
                  key={i}
                  disabled={busy}
                  className="quiz-number"
                  data-answered={!!answers[q.question_number]?.trim()}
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
                  {answers[q.question_number]?.trim() && (
                    <Check aria-hidden="true" size={13} />
                  )}
                </button>
              ))}
            </div>
            <div className="quiz-progress">
              <small>
                {batch.length} of {questions.length} typed answers
              </small>
              <progress
                aria-label="Typed quiz progress"
                value={batch.length}
                max={questions.length}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => jump(questions.length)}
            >
              Review
            </Button>
          </nav>
        </>
      )}
      {review ? (
        <div className="quiz-review">
          <div className="quiz-review-heading">
            <h2>Review answers</h2>
            <p className="muted">
              {quiz.topic} · Select a question to edit your answer.
            </p>
          </div>
          {questions.map((q, i) => {
            const answered = !!answers[q.question_number]?.trim();
            return (
              <button
                key={q.question_number}
                className="quiz-review-row"
                disabled={busy}
                onClick={() => jump(i)}
              >
                <span className="quiz-index">{q.question_number}</span>
                <span>{q.question_text}</span>
                <span className="quiz-state" data-answered={answered}>
                  {answered ? "Answered" : "Unanswered"}
                  {single[q.question_number] && (
                    <small>File graded separately</small>
                  )}
                </span>
                <Pencil size={16} aria-hidden="true" />
              </button>
            );
          })}
          <p className="quiz-total">
            {batch.length} typed {batch.length === 1 ? "answer" : "answers"} ·{" "}
            {max} marks available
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
              Grade {batch.length === 1 ? "this answer" : "these answers"} and
              skip the {questions.length - batch.length} unanswered{" "}
              {questions.length - batch.length === 1 ? "question" : "questions"}
              .
            </label>
          )}
          <Status task={task} />
          <div className="quiz-navigation">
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
        <div key={index}>
          <div className="quiz-question">
            <div className="between quiz-meta">
              <span>
                Question {n} ·{" "}
                {item.question_type
                  .replaceAll("_", " ")
                  .toLowerCase()
                  .replace(/^./, (c) => c.toUpperCase())}
              </span>
              <span>{item.max_marks} marks</span>
            </div>
            <h3>{item.question_text}</h3>
            <div className="incident-box quiz-editor">
              <textarea
                aria-label="Your answer"
                aria-describedby="answer-count"
                rows={4}
                maxLength={5000}
                placeholder="Write your answer…"
                value={answers[n] || ""}
                onChange={(e) => write(e.target.value)}
              />
              <small id="answer-count">{answers[n]?.length || 0} / 5,000</small>
              {!single[n] && (
                <details className="quiz-attachment">
                  <summary>
                    <Paperclip size={17} /> Use audio or a handwritten image{" "}
                    <ChevronDown size={16} />
                  </summary>
                  <Attachment
                    kind="both"
                    showFileHint={false}
                    file={files[n]}
                    setFile={(file) => attach({ ...files, [n]: file })}
                    onText={(t) =>
                      write([answers[n], t].filter(Boolean).join(" "))
                    }
                    disabled={busy}
                  />
                  {files[n] && (
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={gradeFile}
                    >
                      Grade this file separately
                    </Button>
                  )}
                </details>
              )}
            </div>
            <Status task={task} />
            <div className="quiz-navigation">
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
    [quiz, show] = useState<Quiz>();
  const task = useTask();
  const input = useRef<HTMLTextAreaElement>(null);
  if (quiz)
    return (
      <div className="quiz-session">
        <header className="between">
          <h1>
            <ClipboardList size={18} /> Quiz Studio
          </h1>
          <HistoryLink />
        </header>
        <Practice
          quiz={quiz}
          restart={() => {
            show(undefined);
            scrollToQuizTop();
          }}
        />
      </div>
    );
  return (
    <>
      <StudioTitle />
      <form
        className="incident-form quiz-setup"
        onSubmit={(e) => {
          e.preventDefault();
          task.run(
            "Preparing your questions",
            (s) => api("tutor/quiz/generate", { topic: topic.trim() }, s),
            (r) => {
              if (!r.questions.length)
                throw Error(
                  "No questions returned. Try a more specific topic.",
                );
              show(r);
              scrollToQuizTop();
              prefill("/app/quiz", "");
            },
          );
        }}
      >
        <div className="incident-box">
          <textarea
            aria-label="Quiz topic"
            ref={input}
            rows={3}
            minLength={3}
            maxLength={500}
            required
            readOnly={!!task.busy}
            value={topic}
            placeholder="Enter a topic, Act or section, like cheating under BNS Section 318…"
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.nativeEvent.keyCode !== 229 &&
                !matchMedia("(pointer: coarse)").matches
              ) {
                e.preventDefault();
                if (!e.repeat && !task.busy && topic.trim().length >= 3)
                  e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <div className="incident-toolbar">
            <Button
              className="quiz-generate"
              type="submit"
              disabled={!!task.busy || topic.trim().length < 3}
            >
              Generate quiz <ArrowRight />
            </Button>
          </div>
          <Status task={task} cancelable />
        </div>
        <div className="incident-examples">
          <small>Try a topic</small>
          {["BNS Section 304", "Criminal conspiracy", "FIR under BNSS"].map(
            (t) => (
              <button
                key={t}
                className="chip"
                type="button"
                disabled={!!task.busy}
                onClick={() => {
                  set(t);
                  input.current?.focus();
                }}
              >
                {t}
              </button>
            ),
          )}
        </div>
        <p className="muted quiz-note">
          Your account saves quiz scores. This browser also saves graded answers
          and feedback for History.
        </p>
      </form>
    </>
  );
}
export default function Page() {
  const { profile } = useSession();
  return (
    <>
      {!profile?.access && <StudioTitle />}
      <Gate>
        <Studio />
      </Gate>
    </>
  );
}

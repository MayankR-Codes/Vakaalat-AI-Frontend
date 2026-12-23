"use client";
import { useRef, useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  ImageIcon,
  Mic,
  PenLine,
  RotateCcw,
} from "lucide-react";
import { api, upload } from "@/lib/api";
import { saveIrac } from "@/lib/answer-history";
import type { Grade } from "@/lib/types";
import { Gate, useSession, useTask } from "@/components/session";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/navigation";
import { Attachment } from "@/components/attachment";
import { Feedback } from "@/components/feedback";
import { useComposerDock } from "@/components/questions/composer";
import { Picker } from "@/components/questions/picker";
import { Results, type Turn } from "@/components/questions/results";
import "./irac.css";

const formats = {
  text: "Typed answer",
  image: "Handwritten image",
  audio: "Audio",
};
const examples = {
  "Mistaken identity":
    "A takes a suitcase from a station, believing it is their own. It belongs to B. Could A be liable for theft?",
  "Broken promise":
    "A agrees to deliver goods to B by Friday but delivers them a week late. What remedies might B have?",
  "Private defence":
    "A pushes B away to prevent an attack. B falls and is injured. Can A claim private defence?",
};

function Title() {
  return (
    <PageTitle
      title="IRAC Answer Coach"
      desc="Get feedback on Issue, Rule, Application and Conclusion and a score out of 10. Graded answers are saved in this browser."
    />
  );
}

function Coach({ userId }: { userId: number }) {
  const [question, setQuestion] = useState("");
  const [answer, write] = useState("");
  const [mode, choose] = useState<Grade["input_mode"]>("text");
  const [file, attach] = useState<File>();
  const [submission, show] = useState<
    Turn<Grade> & { answer?: string; unsaved?: boolean }
  >();
  const task = useTask();
  const docked = !!submission;
  const { box, capture } = useComposerDock(docked);
  const questionInput = useRef<HTMLTextAreaElement>(null);
  const answerInput = useRef<HTMLTextAreaElement>(null);
  const typed = mode === "text";
  const editing = !docked || (typed && !task.error);
  const ready =
    question.trim().length >= 5 && (typed ? !!answer.trim() : !!file);

  function submit() {
    if (!ready || task.busy) return;
    const fields = { question_text: question.trim() };
    const attempt = {
      query: fields.question_text,
      answer: typed ? answer.trim() : undefined,
    };
    if (!docked) capture();
    show(attempt);
    task.run(
      "Reviewing your answer",
      (s) =>
        typed
          ? api(
              "tutor/irac-coach",
              { ...fields, student_answer: answer.trim() },
              s,
            )
          : api("tutor/irac-coach-file", upload(file!, fields), s),
      (data) => {
        show({ ...attempt, data });
        saveIrac(userId, attempt.query, data).catch(() =>
          show((current) =>
            current?.data === data ? { ...current, unsaved: true } : current,
          ),
        );
        if (typed) write("");
        attach(undefined);
      },
    );
  }

  function reset(action: "new" | "edit" | "retry") {
    capture();
    task.cancel();
    task.setError(undefined);
    show(undefined);
    if (action === "new") setQuestion("");
    if (action !== "edit") {
      write("");
      attach(undefined);
    }
    requestAnimationFrame(() => {
      (action === "new" || !typed
        ? questionInput
        : answerInput
      ).current?.focus();
    });
  }

  const again = (
    <Button size="sm" variant="outline" onClick={() => reset("retry")}>
      <RotateCcw />
      Try the same question again
    </Button>
  );
  return (
    <>
      {submission ? (
        <Results
          title="IRAC Answer Coach"
          regionLabel="IRAC feedback"
          newLabel="New question"
          turns={submission}
          task={task}
          recording={false}
          onNew={() => reset("new")}
          onCancel={() => reset("edit")}
          onRetry={submit}
          renderAnswer={(grade, _, cited) => (
            <div className="turn irac-review">
              {submission.unsaved && (
                <p role="status">
                  Couldn’t save this feedback in this browser. Copy it before
                  leaving.
                </p>
              )}
              {submission.answer && (
                <details>
                  <summary>
                    Your answer <ChevronDown />
                  </summary>
                  <p dir="auto">{submission.answer}</p>
                </details>
              )}
              <Feedback grade={grade} title="IRAC feedback" cited={cited} />
              {typed && again}
            </div>
          )}
        />
      ) : (
        <Title />
      )}

      <form
        className="incident-form irac-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="incident-box" ref={box}>
          {!docked && (
            <label className="irac-question">
              Legal question
              <textarea
                ref={questionInput}
                rows={2}
                minLength={5}
                maxLength={3000}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Paste a problem or exam question…"
                required
              />
            </label>
          )}
          {typed && editing ? (
            <label>
              <span className={docked ? "sr-only" : undefined}>
                Your answer
              </span>
              <textarea
                ref={answerInput}
                rows={docked ? 1 : 4}
                value={task.busy ? "" : answer}
                readOnly={!!task.busy}
                placeholder={
                  docked
                    ? "Try another answer to this question…"
                    : "Identify the issue, state the rule, apply it to the facts and conclude…"
                }
                onChange={(e) => write(e.target.value)}
                required
                maxLength={8000}
              />
            </label>
          ) : (
            !docked &&
            mode !== "text" && (
              <Attachment
                key={mode}
                kind={mode}
                file={file}
                setFile={attach}
                disabled={!!task.busy}
              />
            )
          )}
          {typed && editing && !task.busy && answer.length >= 7500 && (
            <small>{answer.length} / 8,000</small>
          )}
          {!editing ? (
            <div className="irac-actions">
              {submission?.data ? (
                again
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => reset("edit")}
                >
                  <PenLine />
                  Edit submission
                </Button>
              )}
            </div>
          ) : (
            <div className="incident-toolbar">
              {!docked && (
                <fieldset className="incident-options" disabled={!!task.busy}>
                  <Picker
                    label="Answer format"
                    options={formats}
                    value={mode}
                    onChange={(value) => {
                      if (mode !== value) attach(undefined);
                      choose(value);
                    }}
                    icon={typed ? PenLine : mode === "audio" ? Mic : ImageIcon}
                  />
                </fieldset>
              )}
              <div className="incident-actions">
                <Button
                  type="submit"
                  size="icon"
                  aria-label="Get feedback"
                  title="Get feedback"
                  disabled={!!task.busy || !ready}
                >
                  <ArrowUp />
                </Button>
              </div>
            </div>
          )}
        </div>
        {!docked && (
          <div className="incident-examples">
            <small>Try an example</small>
            {Object.entries(examples).map(([label, prompt]) => (
              <button
                className="chip"
                type="button"
                key={label}
                title={prompt}
                onClick={() => {
                  setQuestion(prompt);
                  (typed ? answerInput : questionInput).current?.focus();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </form>
    </>
  );
}
export default function Page() {
  const { profile } = useSession();
  return (
    <>
      {!profile?.access && <Title />}
      <Gate signedOutMessage="Sign in with an account that has study access to get IRAC feedback.">
        {profile?.user && (
          <Coach key={profile.user.id} userId={profile.user.id} />
        )}
      </Gate>
    </>
  );
}

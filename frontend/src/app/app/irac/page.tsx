"use client";
import { useState, useRef } from "react";
import { api, upload } from "@/lib/api";
import type { Grade, Language } from "@/lib/types";
import { Gate, useTask, Status } from "@/components/session";
import { LanguageSelect } from "@/components/controls";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/navigation";
import { Attachment } from "@/components/attachment";
import { Feedback } from "@/components/feedback";

function Coach() {
  const [question, set] = useState(""),
    [answer, write] = useState(""),
    [lang, language] = useState<Language>("en");
  const [mode, choose] = useState<"text" | "image" | "audio">("text");
  const [file, attach] = useState<File>(),
    [grade, show] = useState<Grade>();
  const task = useTask();
  const top = useRef<HTMLDivElement>(null);
  function submit() {
    const fields = { question_text: question.trim(), language: lang };
    task.run(
      "Reviewing your answer",
      (s) =>
        mode === "text"
          ? api(
              "tutor/irac-coach",
              { ...fields, student_answer: answer.trim() },
              s,
            )
          : api("tutor/irac-coach-file", upload(file!, fields), s),
      (g) => {
        show(g);
        attach(undefined);
        top.current?.scrollIntoView();
      },
    );
  }
  return (
    <div ref={top} className="flow">
      {grade ? (
        <>
          <h3>{question}</h3>
          <Feedback grade={grade} title="IRAC feedback" />
          <Button
            onClick={() => {
              show(undefined);
              write("");
              top.current?.scrollIntoView();
            }}
          >
            Try the same question again
          </Button>
        </>
      ) : (
        <form
          className="paper flow"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label>
            Legal question
            <textarea
              rows={4}
              minLength={5}
              maxLength={3000}
              value={question}
              onChange={(e) => set(e.target.value)}
              placeholder="Paste the problem or exam question here…"
              required
            />
          </label>
          <div className="row" role="group" aria-label="Answer format">
            {(["text", "image", "audio"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className="chip"
                aria-pressed={mode === m}
                disabled={!!task.busy}
                onClick={() => {
                  choose(m);
                  if (mode !== m) attach(undefined);
                }}
              >
                {m === "text"
                  ? "Typed answer"
                  : m === "image"
                    ? "Handwritten image"
                    : "Audio"}
              </button>
            ))}
          </div>
          {mode === "text" ? (
            <label>
              Your answer
              <textarea
                rows={9}
                value={answer}
                placeholder="Identify the issue, state the rule, apply it to the facts and conclude…"
                onChange={(e) => write(e.target.value)}
                required
                maxLength={8000}
              />
              <small>{answer.length} / 8,000</small>
            </label>
          ) : (
            <Attachment
              key={mode}
              kind={mode}
              file={file}
              setFile={attach}
              disabled={!!task.busy}
            />
          )}
          <Status task={task} />
          <div className="between row">
            <LanguageSelect value={lang} onChange={language} />
            <Button
              type="submit"
              disabled={
                !!task.busy ||
                question.trim().length < 5 ||
                (mode === "text" ? !answer.trim() : !file)
              }
            >
              Get feedback
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <>
      <PageTitle
        title="IRAC Answer Coach"
        desc="Write an answer using Issue, Rule, Application and Conclusion. Get feedback on each part and a score out of 10."
      />
      <Gate signedOutMessage="Sign in with an account that has study access to get IRAC feedback.">
        <Coach />
      </Gate>
    </>
  );
}

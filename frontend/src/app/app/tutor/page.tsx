"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { ArrowUp, Mic, BookOpen } from "lucide-react";
import { api } from "@/lib/api";
import { sampleQuestions } from "@/lib/sample-questions";
import { modes, type Explanation, type Language, type Mode } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Gate, Status, useTask, useSession } from "@/components/session";
import { PageTitle } from "@/components/navigation";
import { LanguageSelect, OutputActions } from "@/components/controls";
import { Reading, SourceLinks } from "@/components/evidence";
import { Attachment } from "@/components/attachment";

type Turn = { question: string; lang: Language; answer: Explanation };
function parse(text: string, mode: Mode) {
  const question = text
    .replace(
      /(^|\s)[\\/](summary|points|quotes|example|punishment|full)\b/gi,
      (_, space, key) => {
        mode = key.toLowerCase() as Mode;
        return space;
      },
    )
    .trim();
  return { question, mode, query: question + " \\" + mode };
}
function Message({
  turn,
  change,
  disabled,
}: {
  turn: Turn;
  change: (m: Mode) => void;
  disabled: boolean;
}) {
  const { prefill } = useSession();
  const { question, lang, answer: a } = turn;
  const out = a.mode === "out_of_scope";
  const text = [
    a.topic,
    a.act_name,
    a.new_law_section,
    a.old_law_equivalent,
    a.summary,
    a.full_explanation,
    ...(a.points || []),
    ...(a.keywords || []),
    ...(a.official_quotes || []),
    a.punishment_and_bail,
    a.real_world_example,
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <div className="turn flow">
      <div className="bubble">{question}</div>
      <article className="flow answer" lang={lang === "hi" ? "hi" : "en"}>
        <span className="row teal">
          <BookOpen />
          Law Tutor ·{" "}
          {a.mode === "out_of_scope" ? "Outside scope" : modes[a.mode]}
        </span>
        <h2>{a.topic}</h2>
        {!out && (
          <p className="muted">
            {[a.act_name, a.new_law_section, a.old_law_equivalent]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {a.full_explanation && <p>{a.full_explanation}</p>}
        {a.summary && <p>{a.summary}</p>}
        {!!a.points?.length && (
          <ul>
            {a.points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        )}
        {!!a.keywords?.length && (
          <section>
            <h3>Keywords</h3>
            <ul>
              {a.keywords.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </section>
        )}
        {!!a.official_quotes?.length && (
          <section>
            <h3>Act quotes</h3>
            {a.official_quotes.map((q, i) => (
              <blockquote key={i}>{q}</blockquote>
            ))}
          </section>
        )}
        {a.punishment_and_bail && (
          <section>
            <h3>Punishment and bail</h3>
            <p>{a.punishment_and_bail}</p>
          </section>
        )}
        {a.real_world_example && (
          <section>
            <h3>Example</h3>
            <p>{a.real_world_example}</p>
          </section>
        )}
        {!a.summary &&
          !a.full_explanation &&
          !a.points?.length &&
          !a.official_quotes?.length &&
          !a.punishment_and_bail &&
          !a.real_world_example && (
            <p>
              No explanation was returned in this mode. Try a different mode.
            </p>
          )}
        {!out && (
          <>
            <OutputActions text={text} lang={lang} audio={a.audio_url} />
            <SourceLinks data={a} />
          </>
        )}
        <div className="row">
          {out ? (
            <button
              className="chip"
              onClick={() => document.getElementById("question")?.focus()}
            >
              Ask another question
            </button>
          ) : (
            <>
              {a.mode !== "points" && (
                <button
                  className="chip"
                  disabled={disabled}
                  onClick={() => change("points")}
                >
                  Show study points
                </button>
              )}
              {a.mode !== "example" && (
                <button
                  className="chip"
                  disabled={disabled}
                  onClick={() => change("example")}
                >
                  Give an example
                </button>
              )}
              <Link
                href="/app/quiz"
                className="chip"
                onClick={() => prefill("/app/quiz", question.slice(0, 500))}
              >
                Practice this topic
              </Link>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
function Chat() {
  const { draft, prefill } = useSession();
  const [q, set] = useState(() => draft("/app/tutor")),
    [mode, select] = useState<Mode>("full"),
    [lang, language] = useState<Language>("en");
  const [thread, push] = useState<Turn[]>([]),
    [file, attach] = useState<File>(),
    [voice, toggle] = useState(false);
  const task = useTask();
  const parsed = parse(q, mode);
  const latest = useRef<HTMLDivElement>(null);
  function submit(text = q, style = mode, repeat = false) {
    const data = parse(text, style);
    if (data.query.length > 1000 || data.question.length < 3) {
      if (repeat) {
        set(data.question);
        select(style);
      }
      return;
    }
    task.run(
      "Researching your question",
      (s) =>
        api(
          "tutor/explain",
          { query: data.query, include_audio: false, language: lang },
          s,
        ),
      (answer) => {
        push((t) => [...t, { answer, question: data.question, lang }]);
        if (!repeat) {
          set("");
          prefill("/app/tutor", "");
          attach(undefined);
          toggle(false);
        }
        select(data.mode);
        requestAnimationFrame(() =>
          latest.current?.scrollIntoView({ block: "start" }),
        );
      },
    );
  }
  return (
    <div className="chat">
      {!thread.length && (
        <div className="flow suggestions">
          <h2>What would you like to understand?</h2>
          <div className="row">
            {sampleQuestions.map((question) => (
              <button
                key={question}
                className="chip"
                onClick={() => set(question)}
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      )}
      {thread.map((turn, i) => {
        const last = i === thread.length - 1;
        const body = (
          <Message
            turn={turn}
            disabled={!!task.busy}
            change={(m) => submit(turn.question, m, true)}
          />
        );
        return (
          <div key={i} ref={last ? latest : undefined}>
            {last ? <Reading data={turn.answer}>{body}</Reading> : body}
          </div>
        );
      })}
      <form
        className="composer paper flow"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="row mode-list" role="group" aria-label="Study mode">
          {(Object.keys(modes) as Mode[]).map((m) => (
            <button
              type="button"
              key={m}
              className="chip"
              aria-pressed={m === parsed.mode}
              disabled={!!task.busy}
              onClick={() => {
                set(parsed.question);
                select(m);
              }}
            >
              {modes[m]}
            </button>
          ))}
        </div>
        <textarea
          aria-label="Ask Law Tutor"
          id="question"
          placeholder="Ask about an Act, a section or a legal concept…"
          value={q}
          rows={3}
          maxLength={1000}
          disabled={!!task.busy}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {voice && (
          <Attachment
            file={file}
            setFile={attach}
            onText={(t) => set((q + " " + t).trim())}
            disabled={!!task.busy}
          />
        )}
        {parsed.query.length > 1000 && (
          <p role="alert">
            Shorten your question. The mode tag counts towards 1,000 characters.
          </p>
        )}
        <Status task={task} cancelable />
        <div className="between row">
          <div className="row">
            <LanguageSelect value={lang} onChange={language} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Dictate question"
              aria-expanded={voice}
              onClick={() => toggle(!voice)}
            >
              <Mic />
            </Button>
          </div>
          <div className="row">
            <small>{parsed.question ? parsed.query.length : 0}/1000</small>
            <Button
              type="submit"
              disabled={
                !!task.busy ||
                parsed.question.length < 3 ||
                parsed.query.length > 1000
              }
            >
              Ask Tutor <ArrowUp />
            </Button>
          </div>
        </div>
      </form>
      <p className="muted note">
        Each question stands alone. Include the section and relevant context
        again. Check AI answers against the Act.
      </p>
    </div>
  );
}
export default function Tutor() {
  return (
    <>
      <PageTitle
        title="Law Tutor"
        desc="Explore Indian law with study modes and excerpts from the Acts."
      />
      <Gate>
        <Chat />
      </Gate>
    </>
  );
}

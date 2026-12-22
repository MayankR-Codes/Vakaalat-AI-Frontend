"use client";
import { memo, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, GraduationCap } from "lucide-react";
import { api } from "@/lib/api";
import { sampleQuestions } from "@/lib/sample-questions";
import { modes, type Explanation, type Mode } from "@/lib/types";
import { Gate, useSession } from "@/components/session";
import { PageTitle } from "@/components/navigation";
import { OutputActions } from "@/components/controls";
import { useComposer, QuestionForm } from "@/components/questions/composer";
import { Picker } from "@/components/questions/picker";
import { Results, type Turn, type Cite } from "@/components/questions/results";

const examples = {
  "IPC Section 420": sampleQuestions[0],
  "Theft under BNS": sampleQuestions[1],
  Snatching: sampleQuestions[2],
};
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

// Reuse the explanation while the study controls react to composer changes.
const ExplanationBody = memo(function ExplanationBody({
  data: a,
  lang,
  cited,
}: {
  data: Explanation;
  lang: Turn<Explanation>["language"];
  cited: Cite;
}) {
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
    <>
      <span className="row teal">
        <BookOpen />
        Law Tutor ·{" "}
        {a.mode === "out_of_scope" ? "Outside scope" : modes[a.mode]}
      </span>
      <h2>{cited(a.topic)}</h2>
      {!out && (
        <p className="muted">
          {[a.act_name, a.new_law_section, a.old_law_equivalent]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {a.full_explanation && <p>{cited(a.full_explanation)}</p>}
      {a.summary && <p>{cited(a.summary)}</p>}
      {!!a.points?.length && (
        <ul>
          {a.points.map((p, i) => (
            <li key={i}>{cited(p)}</li>
          ))}
        </ul>
      )}
      {!!a.keywords?.length && (
        <section>
          <h3>Keywords</h3>
          <ul>
            {a.keywords.map((p, i) => (
              <li key={i}>{cited(p)}</li>
            ))}
          </ul>
        </section>
      )}
      {!!a.official_quotes?.length && (
        <section>
          <h3>Act quotes</h3>
          {a.official_quotes.map((q, i) => (
            <blockquote key={i}>{cited(q)}</blockquote>
          ))}
        </section>
      )}
      {a.punishment_and_bail && (
        <section>
          <h3>Punishment and bail</h3>
          <p>{cited(a.punishment_and_bail)}</p>
        </section>
      )}
      {a.real_world_example && (
        <section>
          <h3>Example</h3>
          <p>{cited(a.real_world_example)}</p>
        </section>
      )}
      {!a.summary &&
        !a.full_explanation &&
        !a.points?.length &&
        !a.official_quotes?.length &&
        !a.punishment_and_bail &&
        !a.real_world_example && (
          <p>No explanation was returned in this mode. Try a different mode.</p>
        )}
      {!out && (
        <>
          <OutputActions text={text} lang={lang} audio={a.audio_url} />
          {!a.source_citations?.length && !a.citation_details?.length && (
            <small className="muted">
              No sources were returned with this answer.
            </small>
          )}
        </>
      )}
    </>
  );
});

function Message({
  turn,
  cited,
  change,
  disabled,
}: {
  turn: Turn<Explanation> & { data: Explanation };
  cited: Cite;
  change: (m: Mode) => void;
  disabled: boolean;
}) {
  const { prefill } = useSession();
  const { query: question, language: lang, data: a } = turn;
  const out = a.mode === "out_of_scope";
  return (
    <div className="turn">
      <article className="flow answer" lang={lang === "hi" ? "hi" : "en"}>
        <ExplanationBody data={a} lang={lang} cited={cited} />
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

type Request = Turn<Explanation> & {
  mode: Mode;
  original: string;
  repeat: boolean;
};

function Chat() {
  const { draft, prefill } = useSession();
  const [mode, select] = useState<Mode>("full");
  const [thread, setThread] = useState<Turn<Explanation>[]>([]);
  const [pending, setPending] = useState<Request>();
  const turns = useMemo(
    () => (pending ? [...thread, pending] : thread),
    [thread, pending],
  );
  const docked = !!pending || thread.length > 0;
  const {
    q,
    lang,
    busy,
    analysis,
    form,
    recording,
    begin,
    restore,
    reset,
    edit,
  } = useComposer(docked, { initial: draft("/app/tutor"), reviewAudio: true });
  const parsed = parse(q, mode);

  function send(request: Request) {
    if (busy) return;
    const { query, language, mode, original, repeat } = request;
    const tagged = parse(query, mode).query;
    if (tagged.length > 1000 || query.length < 3) {
      edit(query);
      select(mode);
      return;
    }
    begin(repeat ? undefined : original);
    setPending(request);
    analysis.run(
      "Researching your question",
      async (signal) => {
        try {
          return await api(
            "tutor/explain",
            { query: tagged, include_audio: false, language },
            signal,
          );
        } catch (error) {
          if (!signal.aborted && !repeat) restore(original);
          throw error;
        }
      },
      (data) => {
        setThread((previous) => [...previous, { query, language, data }]);
        setPending(undefined);
        if (!repeat) prefill("/app/tutor", "");
        select(mode);
      },
    );
  }
  function restart() {
    setPending(undefined);
    setThread([]);
    prefill("/app/tutor", "");
    reset();
  }
  function cancel() {
    if (!pending) return;
    analysis.cancel();
    setPending(undefined);
    if (!pending.repeat) restore(pending.original);
    if (!thread.length) reset(q || pending.original);
  }
  return (
    <>
      {docked ? (
        <Results<Explanation>
          title="Law Tutor"
          newLabel="New question"
          regionLabel="Law Tutor answers"
          turns={turns}
          task={analysis}
          recording={recording}
          onNew={restart}
          onCancel={cancel}
          onRetry={() => {
            if (pending) send(pending);
          }}
          renderAnswer={(data, turn, cited) => (
            <Message
              turn={{ ...turn, data }}
              cited={cited}
              disabled={busy}
              change={(next) =>
                send({
                  query: turn.query,
                  language: lang,
                  mode: next,
                  original: turn.query,
                  repeat: true,
                })
              }
            />
          )}
        />
      ) : (
        <PageTitle
          title="Law Tutor"
          desc="Explore Indian law with study modes and excerpts from the Acts."
        />
      )}
      <QuestionForm
        form={form}
        label="Ask Law Tutor"
        sendLabel="Ask Tutor"
        micLabel="Dictate question"
        placeholder={
          docked
            ? "Ask a new question about Indian law…"
            : "Ask about an Act, a section or a legal concept…"
        }
        examples={examples}
        minimum={3}
        short={parsed.question.length < 3}
        overLimit={parsed.query.length > 1000}
        limitMessage={
          parsed.query.length > 1000
            ? "Shorten your question. The mode tag counts towards 1,000 characters."
            : undefined
        }
        onSubmit={() =>
          send({
            query: parsed.question,
            mode: parsed.mode,
            language: lang,
            original: q,
            repeat: false,
          })
        }
      >
        <Picker<Mode>
          label="Study mode"
          options={modes}
          value={parsed.mode}
          icon={GraduationCap}
          onChange={(next) => {
            edit(parsed.question);
            select(next);
          }}
        />
      </QuestionForm>
      {!docked && (
        <p className="muted tutor-note">
          Each question stands alone. Include the relevant context and check
          answers against the Act.
        </p>
      )}
    </>
  );
}
export default function Tutor() {
  const { profile } = useSession();
  return (
    <>
      {!profile?.access && (
        <PageTitle
          title="Law Tutor"
          desc="Explore Indian law with study modes and excerpts from the Acts."
        />
      )}
      <Gate>
        <Chat />
      </Gate>
    </>
  );
}

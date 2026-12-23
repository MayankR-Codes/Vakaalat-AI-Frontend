"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  MessagesSquare,
  NotebookPen,
  Search,
} from "lucide-react";
import { api } from "@/lib/api";
import {
  readIrac,
  removeIrac,
  readQuizAnswers,
  type QuizDetails,
  type IracRecord,
} from "@/lib/answer-history";
import { Analysis } from "./questions/analysis";
import { ExplanationBody } from "./questions/explanation";
import type { Grade, HistoryItem, SearchRecord } from "@/lib/types";
import { CopyButton } from "./controls";
import { Feedback } from "./feedback";
import { SourceDialog, sources } from "./evidence";
import { Skeleton, useSession } from "./session";
import { Button } from "./ui/button";
import "./history.css";

const tools = {
  offense: { label: "Offense Identifier", icon: MessagesSquare },
  tutor: { label: "Law Tutor", icon: BookOpen },
  quiz: { label: "Quiz Studio", icon: ClipboardCheck },
  irac: { label: "IRAC Coach", icon: NotebookPen },
};
type Tool = keyof typeof tools;
type Filter = "all" | Tool;
type View = "full" | "recent" | "searches";
type Entry =
  | (SearchRecord & { tool: "offense" | "tutor" })
  | (HistoryItem & {
      tool: "quiz";
      id: number;
      query: string;
      answers?: QuizDetails["answers"];
    })
  | (IracRecord & { tool: "irac" });

type Page = { rows: Entry[]; next?: number };

async function loadPage(
  tool: Tool,
  userId: number,
  before: number | undefined,
  signal: AbortSignal,
): Promise<Page> {
  if (tool === "irac") {
    const attempts = await readIrac(userId);
    return { rows: attempts.map((row) => ({ ...row, tool })) };
  }
  if (tool === "quiz") {
    const scores = await api("tutor/quiz/history", undefined, signal);
    const details = await readQuizAnswers(userId, scores).catch(
      () => undefined,
    );
    return {
      rows: scores.map((row) => ({
        ...row,
        tool,
        id: row.attempt_id,
        query: row.topic,
        answers: details?.get(row.attempt_id)?.answers,
      })),
    };
  }
  const records = await api(
    tool === "offense" ? "offense/history" : "tutor/history",
    before ? { before_id: before } : undefined,
    signal,
  );
  const last = records.at(-1)?.id;
  return {
    rows: records.map((row) => ({ ...row, tool })),
    // Both search endpoints return 20 rows per page, newest ID first.
    next:
      records.length === 20 && last && (!before || last < before)
        ? last
        : undefined,
  };
}

function useHistorySource(tool: Tool, userId: number, count: number) {
  const [page, setPage] = useState<Page>();
  const [failed, setFailed] = useState(false);
  const before = page?.next;
  const loading =
    !failed && count > 0 && (!page || (!!before && page.rows.length < count));
  useEffect(() => {
    if (!loading) return;
    const controller = new AbortController();
    loadPage(tool, userId, before, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setPage((prev) =>
          before && prev
            ? { ...result, rows: [...prev.rows, ...result.rows] }
            : result,
        );
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    return () => controller.abort();
  }, [tool, userId, before, loading]);
  return {
    tool,
    page,
    loading,
    failed,
    retry: () => setFailed(false),
    remove: (id: number) =>
      setPage(
        (prev) =>
          prev && { ...prev, rows: prev.rows.filter((row) => row.id !== id) },
      ),
  };
}

function SearchAnswer({
  entry,
  query,
}: {
  entry: SearchRecord & { tool: "offense" | "tutor" };
  query: string;
}) {
  const result = entry.response;
  const citations = sources(result || {});
  return (
    <>
      {!result || !Object.keys(result).length ? (
        <p>No answer was saved for this search.</p>
      ) : entry.tool === "offense" ? (
        <Analysis data={result} />
      ) : (
        <article className="answer flow">
          <ExplanationBody data={result} />
        </article>
      )}
      <div className="row">
        <CopyButton text={query} label="Copy search" />
        {!!citations.length && (
          <SourceDialog items={citations}>
            View sources ({citations.length})
          </SourceDialog>
        )}
      </div>
    </>
  );
}

function GradedAnswer({ grade, title }: { grade: Grade; title: string }) {
  return (
    <section className="graded-answer">
      {grade.input_mode === "text" && (
        <p>
          <strong>Your answer</strong>
          <br />
          {grade.extracted_answer}
        </p>
      )}
      <Feedback grade={grade} title={title} showModelAnswer />
    </section>
  );
}

function HistoryRow({
  entry,
  onRemove,
}: {
  entry: Entry;
  onRemove: (id: number) => Promise<void>;
}) {
  const { prefill } = useSession();
  const [removeFailed, setRemoveFailed] = useState(false);
  const { label, icon: Icon } = tools[entry.tool];
  const query =
    entry.tool === "tutor"
      ? entry.query.replace(
          /\s+\\(?:summary|points|quotes|example|punishment|full)$/i,
          "",
        )
      : entry.query;
  const date = new Date(entry.created_at);
  return (
    <details className="search-record">
      <summary>
        <Icon aria-hidden="true" />
        <span>
          <small>
            {label} ·{" "}
            <time dateTime={entry.created_at}>
              {date.toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </time>
          </small>
          <span dir="auto">{query}</span>
        </span>
        {entry.tool === "quiz" && (
          <b>
            {entry.total_score} / {entry.max_score}
          </b>
        )}
        {entry.tool === "irac" && (
          <b>
            {entry.grade.score} / {entry.grade.max_marks}
          </b>
        )}
        <ChevronDown aria-hidden="true" />
      </summary>
      <div>
        {entry.tool === "quiz" ? (
          <>
            <p>
              {entry.percentage}% · Session {entry.session_id} · Attempt{" "}
              {entry.attempt_id}
            </p>
            {entry.answers?.length ? (
              entry.answers.map(({ question, grade }) => (
                <section
                  className="history-question"
                  key={grade.question_number}
                >
                  <h3>Question {grade.question_number}</h3>
                  <p>{question}</p>
                  <GradedAnswer grade={grade} title="Quiz feedback" />
                </section>
              ))
            ) : (
              <p className="muted">
                Only the score is available for this attempt. Its answers aren’t
                saved in this browser.
              </p>
            )}
            <Button asChild variant="link" size="sm">
              <Link
                href="/app/quiz"
                onClick={() => prefill("/app/quiz", entry.topic)}
              >
                Practice this topic again <ArrowRight />
              </Link>
            </Button>
          </>
        ) : entry.tool === "irac" ? (
          <>
            <GradedAnswer grade={entry.grade} title="IRAC feedback" />
            <Button
              variant="link"
              size="sm"
              onClick={() => {
                if (
                  window.confirm("Remove this IRAC attempt from this browser?")
                )
                  onRemove(entry.id).catch(() => setRemoveFailed(true));
              }}
            >
              Remove from this browser
            </Button>
            {removeFailed && (
              <p role="alert">Couldn’t remove this attempt. Try again.</p>
            )}
          </>
        ) : (
          <SearchAnswer query={query} entry={entry} />
        )}
      </div>
    </details>
  );
}

export function History({ view = "full" }: { view?: View }) {
  const { profile } = useSession();
  if (!profile?.user) return null;
  return (
    <Activity key={profile.user.id} userId={profile.user.id} view={view} />
  );
}

function Activity({ userId, view }: { userId: number; view: View }) {
  const recent = view === "recent";
  const searches = view === "searches";
  const step = recent ? 3 : searches ? 5 : 10;
  const [count, setCount] = useState(step);
  const [filter, setFilter] = useState<Filter>("all");
  const limit = (tool: Tool) =>
    filter === "all" || filter === tool ? count : 0;
  const offense = useHistorySource("offense", userId, limit("offense"));
  const tutor = useHistorySource("tutor", userId, limit("tutor"));
  const quiz = useHistorySource("quiz", userId, searches ? 0 : limit("quiz"));
  const irac = useHistorySource("irac", userId, searches ? 0 : limit("irac"));
  const feeds = searches ? [offense, tutor] : [offense, tutor, quiz, irac];
  const filters: Filter[] = ["all", ...feeds.map((feed) => feed.tool)];
  const active = feeds.filter((feed) => limit(feed.tool));
  const pending = active.some((feed) => feed.loading);
  const failed = active.filter((feed) => feed.failed);
  const rows = active
    .flatMap((feed) => feed.page?.rows ?? [])
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const more =
    rows.length > count ||
    active.some((feed) => !feed.failed && feed.page?.next);
  return (
    <section
      className={searches ? "history account-searches" : "history"}
      aria-label={searches ? "Recent searches" : "Saved activity"}
    >
      {!recent && (
        <div className="between">
          {searches && <h2>Recent searches</h2>}
          <div
            className="search-filters"
            role="group"
            aria-label={searches ? "Filter searches" : "Filter history"}
          >
            {filters.map((key) => (
              <button
                key={key}
                aria-pressed={key === filter}
                onClick={() => {
                  setFilter(key);
                  setCount(step);
                }}
              >
                {key === "all" ? "All" : tools[key].label}
              </button>
            ))}
          </div>
        </div>
      )}
      {failed.map((feed) => (
        <div key={feed.tool} role="alert" className="notice">
          Couldn’t load {tools[feed.tool].label} history.
          <Button size="sm" variant="link" onClick={feed.retry}>
            Retry
          </Button>
        </div>
      ))}
      {!pending && !failed.length && !rows.length && (
        <p className="search-empty">
          <Search aria-hidden="true" />
          No {filter === "all" ? "" : tools[filter].label + " "}
          {searches ? "searches" : "activity"} yet.
        </p>
      )}
      {rows.slice(0, count).map((entry) => (
        <HistoryRow
          key={entry.tool + entry.id}
          entry={entry}
          onRemove={async (id) => {
            await removeIrac(userId, id);
            irac.remove(id);
          }}
        />
      ))}
      {pending && <Skeleton />}
      {!recent && more && !pending && (
        <Button size="sm" variant="link" onClick={() => setCount(count + step)}>
          Show more <ChevronDown />
        </Button>
      )}
      {view === "full" && (
        <p className="history-note">
          {(filter === "all" || filter === "quiz") &&
            "Quiz Studio shows your latest 50 graded attempts. "}
          {(filter === "all" || filter === "irac") &&
            "IRAC feedback is saved only in this browser."}
        </p>
      )}
    </section>
  );
}

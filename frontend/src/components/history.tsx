"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { HistoryItem } from "@/lib/types";
import { Skeleton, useSession } from "./session";
import { Button } from "./ui/button";
export function History({ recent = false }: { recent?: boolean }) {
  const { prefill } = useSession();
  const [items, set] = useState<HistoryItem[]>();
  const [error, report] = useState<ApiError>(),
    [key, retry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    api("tutor/quiz/history", undefined, c.signal)
      .then((data) => {
        if (!c.signal.aborted) set(data);
      })
      .catch((err) => {
        if (!c.signal.aborted) report(err);
      });
    return () => c.abort();
  }, [key]);
  if (error)
    return (
      <div className="notice" role="alert">
        {error.message}{" "}
        {error.status === 401 ? (
          <Link href="/login?next=/app/quiz/history">Sign in</Link>
        ) : error.status === 402 ? (
          <Link href="/app/account">Review access</Link>
        ) : (
          <button
            onClick={() => {
              report(undefined);
              retry(key + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
    );
  if (!items) return <Skeleton />;
  if (!items.length)
    return (
      <div className="paper flow">
        <h3>No attempts yet</h3>
        <p>Graded quizzes and separately assessed answers will appear here.</p>
        <Link href="/app/quiz" className="inline-link">
          Start a quiz <ArrowRight />
        </Link>
      </div>
    );
  return (
    <div className="history">
      {items.slice(0, recent ? 3 : 50).map((a) => (
        <div key={a.attempt_id} className="history-row">
          <div>
            <b>{a.topic}</b>
            <small>
              {new Date(a.created_at).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              · Session {a.session_id}
            </small>
          </div>
          <div>
            <b>
              {a.total_score} / {a.max_score}
            </b>
            <small>{a.percentage}%</small>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link
              href="/app/quiz"
              onClick={() => prefill("/app/quiz", a.topic)}
            >
              Practice this topic again <ArrowRight />
            </Link>
          </Button>
        </div>
      ))}
    </div>
  );
}

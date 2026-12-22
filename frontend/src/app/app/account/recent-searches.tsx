import { useEffect, useState } from "react";
import { BookOpen, ChevronDown, MessagesSquare, Search } from "lucide-react";
import { CopyButton } from "@/components/controls";
import { Skeleton } from "@/components/session";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { SearchRecord } from "@/lib/types";

const tools = {
  offense: { label: "Offense Identifier", icon: MessagesSquare },
  tutor: { label: "Law Tutor", icon: BookOpen },
};
type Tool = keyof typeof tools;
type Entry = SearchRecord & { tool: Tool };
type Filter = "all" | Tool;
const filters: Filter[] = ["all", "offense", "tutor"];

function SearchRow({ entry }: { entry: Entry }) {
  const { label, icon: Icon } = tools[entry.tool];
  const query =
    entry.tool === "tutor"
      ? entry.query.replace(
          /\s+\\(?:summary|points|quotes|example|punishment|full)$/i,
          "",
        )
      : entry.query;
  const result = entry.response;
  const preview =
    result?.plain_explanation ||
    result?.summary ||
    result?.full_explanation ||
    result?.points?.join("\n") ||
    result?.official_quotes?.join("\n") ||
    result?.punishment_and_bail ||
    result?.real_world_example;
  return (
    <details className="search-record">
      <summary>
        <Icon aria-hidden="true" />
        <span>
          <small>
            {label} ·{" "}
            <time dateTime={entry.created_at}>
              {new Date(entry.created_at).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </time>
          </small>
          <span>{query}</span>
        </span>
        <ChevronDown aria-hidden="true" />
      </summary>
      <div>
        {preview && <p>{preview}</p>}
        <CopyButton text={query} label="Copy search" />
      </div>
    </details>
  );
}

export function RecentSearches() {
  const [filter, setFilter] = useState<Filter>("all");
  const [count, setCount] = useState(5);
  const [attempt, retry] = useState(0);
  const [history, setHistory] = useState<{
    entries: Entry[];
    failed: Tool[];
  }>();

  useEffect(() => {
    const controller = new AbortController();
    const kinds: Tool[] = ["offense", "tutor"];
    Promise.allSettled(
      kinds.map(async (tool) => {
        const rows = await api(
          tool === "offense" ? "offense/history" : "tutor/history",
          undefined,
          controller.signal,
        );
        return rows.map((row) => ({ ...row, tool }));
      }),
    ).then((results) => {
      if (controller.signal.aborted) return;
      const entries: Entry[] = [];
      const failed: Tool[] = [];
      results.forEach((item, i) => {
        if (item.status === "fulfilled") entries.push(...item.value);
        else failed.push(kinds[i]);
      });
      entries.sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
      );
      setHistory({ entries, failed });
    });
    return () => controller.abort();
  }, [attempt]);

  const rows =
    history?.entries.filter(
      (entry) => filter === "all" || entry.tool === filter,
    ) ?? [];
  const unavailable =
    history?.failed.filter((tool) => filter === "all" || tool === filter) ?? [];
  return (
    <section className="account-searches" aria-label="Recent searches">
      <div className="between">
        <h2>Recent searches</h2>
        <div
          className="search-filters"
          role="group"
          aria-label="Filter searches"
        >
          {filters.map((key) => (
            <button
              key={key}
              aria-pressed={key === filter}
              onClick={() => {
                setFilter(key);
                setCount(5);
              }}
            >
              {key === "all" ? "All" : tools[key].label}
            </button>
          ))}
        </div>
      </div>
      {!history && <Skeleton />}
      {unavailable.length > 0 && (
        <div role="alert" className="notice">
          Couldn’t load{" "}
          {unavailable.map((key) => tools[key].label).join(" and ")} history.
          <Button
            size="sm"
            variant="link"
            onClick={() => {
              setHistory(undefined);
              retry((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </div>
      )}
      {history && !unavailable.length && !rows.length && (
        <p className="search-empty">
          <Search aria-hidden="true" />
          No {filter === "all" ? "" : tools[filter].label + " "}searches yet.
        </p>
      )}
      {rows.slice(0, count).map((entry) => (
        <SearchRow key={entry.tool + entry.id} entry={entry} />
      ))}
      {rows.length > count && (
        <Button size="sm" variant="link" onClick={() => setCount(count + 5)}>
          Show more <ChevronDown />
        </Button>
      )}
    </section>
  );
}

import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BookOpen,
  ChevronDown,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Excerpt, sources } from "@/components/evidence";
import { Status, type useTask } from "@/components/session";
import type { Evidence, Language, Source } from "@/lib/types";

export type Cite = (text: string) => ReactNode;
function citationRenderer(
  items: Source[],
  open: (index: number) => void,
): Cite {
  // Link only markers in the response that resolve to a returned source.
  function cited(value = "") {
    return (value || "").split(/(\[[^\]\n]+\])/g).map((part, i) => {
      if (i % 2 === 0) return part;
      const label = part.slice(1, -1);
      let index = items.findIndex((s) => s.label === part || s.label === label);
      if (index < 0 && /^\d+$/.test(label)) index = Number(label) - 1;
      if (!items[index]) return part;
      return (
        <button
          className="incident-citation"
          key={i}
          aria-label={`Open citation ${index + 1}: ${items[index].label}`}
          onClick={() => open(index)}
        >
          {part}
        </button>
      );
    });
  }

  return cited;
}

export type Turn<T extends Evidence> = {
  query: string;
  language: Language;
  data?: T;
};
type Selection = {
  items: Source[];
  index: number;
  turn: Turn<Evidence>;
  origin: HTMLElement;
};
// Join PDF line wraps while keeping paragraphs, headings and numbered clauses.
function reflowPassage(text = "") {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(
      /([^\n])\n(?![ \t]*(?:\n|\([\w]+\)|\d+[.\[]|[A-Z][A-Z ]{4,}))/g,
      "$1 ",
    );
}

const SourcePanel = memo(function SourcePanel({
  items,
  selection,
  close,
}: {
  items: Source[];
  selection: Selection;
  close: () => void;
}) {
  const { index } = selection;
  const [expanded, setExpanded] = useState(false);
  const resizeLabel = expanded ? "Restore sources" : "Expand sources";
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width: 960px)").matches,
  );
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const media = matchMedia("(max-width: 960px)");
    const update = () => setMobile(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const focusPassage = useCallback(() => {
    const container = list.current;
    const passage =
      container?.children[selection.index]?.querySelector("details");
    if (!container || !passage) return;
    passage.open = true;
    passage.querySelector("summary")?.focus({ preventScroll: true });
    const bounds = container.getBoundingClientRect();
    const rect = passage.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom)
      container.scrollTop += rect.top - bounds.top;
  }, [selection]);
  useLayoutEffect(() => {
    if (!mobile) focusPassage();
  }, [focusPassage, mobile]);
  const content = (
    <>
      <div className="between">
        {mobile ? <Dialog.Title>Sources</Dialog.Title> : <h2>Sources</h2>}
        <Button
          size="icon"
          variant="ghost"
          className="ml-auto"
          aria-label={resizeLabel}
          title={resizeLabel}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Close source panel"
          onClick={close}
        >
          <X />
        </Button>
      </div>
      <ol ref={list} tabIndex={0} aria-label="Source passages" key={index}>
        {items.map((item, i) => (
          <li key={i}>
            <details open={i === index}>
              <summary>
                <span>
                  {i + 1}. {item.label || item.act_name}
                </span>
                <ChevronDown aria-hidden="true" size={17} />
              </summary>
              <Excerpt
                item={{ ...item, excerpt: reflowPassage(item.excerpt) }}
              />
            </details>
          </li>
        ))}
      </ol>
    </>
  );
  return mobile ? (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="incident-backdrop" />
        <Dialog.Content
          className="incident-sources"
          data-expanded={expanded}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            focusPassage();
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          {content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  ) : (
    <aside
      className="incident-sources"
      data-expanded={expanded}
      aria-label="Sources"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      {content}
    </aside>
  );
});

type ResultProps<T extends Evidence> = {
  turns: Turn<T> | Turn<T>[];
  title: string;
  newLabel: string;
  regionLabel: string;
  renderAnswer: (answer: T, turn: Turn<T>, cited: Cite) => ReactNode;
  task: ReturnType<typeof useTask>;
  onCancel: () => void;
  onNew: () => void;
  onRetry: () => void;
  recording: boolean;
};

export function Results<T extends Evidence>({
  turns,
  title,
  newLabel,
  regionLabel,
  renderAnswer,
  task,
  onCancel,
  onNew,
  onRetry,
  recording,
}: ResultProps<T>) {
  const [selection, select] = useState<Selection | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const current = Array.isArray(turns) ? turns[turns.length - 1] : turns;
  const panel = selection?.turn === current ? selection : null;
  useLayoutEffect(() => {
    const region = scroll.current;
    const target = region?.lastElementChild;
    if (!region || !target) return;
    region.scrollTop +=
      target.getBoundingClientRect().top - region.getBoundingClientRect().top;
    if (task.busy) region.focus({ preventScroll: true });
  }, [current, task.busy]);

  const open = useCallback(
    (items: Source[], index: number) => {
      select({
        items,
        index,
        turn: current,
        origin: document.activeElement as HTMLElement,
      });
    },
    [current],
  );
  const close = useCallback(() => {
    select(null);
    requestAnimationFrame(() => panel?.origin.focus({ preventScroll: true }));
  }, [panel]);

  // Keep citations stable while the user types or records the next question.
  const results = useMemo(() => {
    const list = Array.isArray(turns) ? turns : [turns];
    return list.map((submission) => {
      const passages = submission.data ? sources(submission.data) : [];
      const cited = citationRenderer(passages, (index) =>
        open(passages, index),
      );
      return { submission, passages, cited };
    });
  }, [turns, open]);
  const items = results[results.length - 1].passages;

  return (
    <>
      <div className="incident-thread">
        <h1 className="sr-only">{title}</h1>
        <div className="incident-tools">
          <Button
            size="sm"
            variant="outline"
            disabled={recording}
            onClick={onNew}
          >
            <Plus />
            {newLabel}
          </Button>
          {!!items.length && (
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={!!panel}
              onClick={() => (panel ? close() : open(items, 0))}
            >
              <BookOpen />
              View sources ({items.length})
            </Button>
          )}
        </div>
        <div
          className="incident-scroll"
          tabIndex={0}
          role="region"
          aria-label={regionLabel}
          ref={scroll}
        >
          {results.map(({ submission, passages, cited }, i) => {
            const last = i === results.length - 1;
            const { data } = submission;
            return (
              <div className="incident-result" key={i}>
                <div className="incident-query" dir="auto">
                  {submission.query.length > 180 ||
                  submission.query.split("\n").length > 3 ? (
                    <details key={last ? task.busy : ""}>
                      <summary>
                        <span>{submission.query.slice(0, 120)}…</span>
                        <ChevronDown size={16} aria-hidden="true" />
                        <span>Show less</span>
                      </summary>
                      {submission.query}
                    </details>
                  ) : (
                    submission.query
                  )}
                </div>

                {last && (
                  <Status task={{ ...task, cancel: onCancel }} cancelable />
                )}
                {last && task.error && (
                  <Button size="sm" disabled={recording} onClick={onRetry}>
                    <RotateCcw />
                    Retry
                  </Button>
                )}
                {data && renderAnswer(data, submission, cited)}
                {!last && !!passages.length && (
                  <Button
                    size="sm"
                    variant="link"
                    onClick={() => open(passages, 0)}
                  >
                    <BookOpen />
                    Sources for this answer ({passages.length})
                  </Button>
                )}
                {last && (
                  <span role="status" className="sr-only">
                    {data && "Answer ready"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {panel && (
        <SourcePanel items={panel.items} selection={panel} close={close} />
      )}
    </>
  );
}

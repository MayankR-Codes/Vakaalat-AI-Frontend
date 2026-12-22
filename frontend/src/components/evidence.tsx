"use client";
import { useRef, useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, BookOpen, FileText, X } from "lucide-react";
import { motion } from "framer-motion";
import type { Evidence, Source } from "@/lib/types";
import { Button } from "./ui/button";

export function sources(data: Evidence) {
  const details = data.citation_details || [];
  const missing = (data.source_citations || []).filter(
    (label) => !details.some((d) => d.label === label),
  );
  return [
    ...details,
    ...missing.map((label) => ({
      label,
      act_name: "",
      pages: "",
      excerpt: "",
    })),
  ];
}
export function Excerpt({ item }: { item: Source }) {
  return (
    <div className="excerpt flow">
      <div>
        <h3>{item.act_name || item.label}</h3>
        {item.pages && (
          <p className="muted">
            PDF{" "}
            {item.pages.includes(",") || item.pages.includes("-")
              ? "pages"
              : "page"}{" "}
            {item.pages}
          </p>
        )}
      </div>
      {item.excerpt ? (
        <blockquote>{item.excerpt}</blockquote>
      ) : (
        <p>Only a source label was returned. No excerpt is available.</p>
      )}
      <small>
        Check the full Act and any amendments before relying on this passage.
      </small>
    </div>
  );
}
export function SourceDialog({
  items,
  index = 0,
  children,
  primary = false,
}: {
  items: Source[];
  index?: number;
  children: ReactNode;
  primary?: boolean;
}) {
  const [at, set] = useState(index);
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) set(index);
      }}
    >
      <Dialog.Trigger asChild>
        <button
          className={
            primary
              ? "chip source"
              : "text-btn btn compact inline-flex items-center gap-2"
          }
        >
          {children}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          className="source-sheet"
          aria-describedby={undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" && at < items.length - 1) set(at + 1);
            if (e.key === "ArrowLeft" && at > 0) set(at - 1);
          }}
        >
          <div className="between">
            <Dialog.Close asChild>
              <Button variant="ghost" size="sm">
                <ArrowLeft /> Back
              </Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close source">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Title className="row">
            <BookOpen /> Source excerpt
          </Dialog.Title>
          {items.length > 1 && (
            <div className="between">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous source"
                disabled={!at}
                onClick={() => set(at - 1)}
              >
                <ArrowLeft />
              </Button>
              <span aria-live="polite">
                {at + 1} of {items.length}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next source"
                disabled={at === items.length - 1}
                onClick={() => set(at + 1)}
              >
                <ArrowRight />
              </Button>
            </div>
          )}
          <Excerpt key={at} item={items[at]} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function SourceLinks({
  data,
  select,
}: {
  data: Evidence;
  select?: (n: number) => void;
}) {
  const items = sources(data);
  if (!items.length)
    return <p className="muted">No sources were returned with this answer.</p>;
  return (
    <div className="source-links">
      <SourceDialog items={items}>
        <BookOpen />
        View sources ({items.length})
      </SourceDialog>
      <div className="row">
        {items.map((s, i) =>
          select ? (
            <button className="chip source" key={i} onClick={() => select(i)}>
              <FileText />
              {s.label}
            </button>
          ) : (
            <SourceDialog items={items} index={i} key={i} primary>
              <FileText />
              {s.label}
            </SourceDialog>
          ),
        )}
      </div>
    </div>
  );
}
export function Reading({
  data,
  children,
}: {
  data?: Evidence;
  children: ReactNode;
}) {
  const items = data ? sources(data) : [];
  const [active, set] = useState<number | null>(0);
  const origin = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLElement>(null);
  const visible = active != null && !!items[active];
  return (
    <div className={visible ? "reading with-source" : "reading"}>
      <div className="min-w-0">
        {children}
        {!!items.length && (
          <div className="desktop-links">
            <SourceLinks
              data={data!}
              select={(i) => {
                origin.current = document.activeElement as HTMLElement;
                set(i);
                requestAnimationFrame(() => panel.current?.focus());
              }}
            />
          </div>
        )}
      </div>
      {visible && (
        <motion.aside
          tabIndex={-1}
          ref={panel}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          className="source-panel paper flow"
        >
          <div className="between">
            <strong className="row">
              <BookOpen /> Sources
            </strong>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close source panel"
              onClick={() => {
                set(null);
                origin.current?.focus();
              }}
            >
              <X />
            </Button>
          </div>
          <select
            aria-label="Choose passage"
            value={active}
            onChange={(e) => set(+e.target.value)}
          >
            {items.map((item, i) => (
              <option key={i} value={i}>
                {i + 1}. {item.label}
              </option>
            ))}
          </select>
          <Excerpt item={items[active]} />
        </motion.aside>
      )}
    </div>
  );
}

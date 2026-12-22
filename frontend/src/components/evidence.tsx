"use client";
import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, BookOpen, X } from "lucide-react";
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
  children,
}: {
  items: Source[];
  children: ReactNode;
}) {
  const [at, set] = useState(0);
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) set(0);
      }}
    >
      <Dialog.Trigger asChild>
        <button className="text-btn btn compact inline-flex items-center gap-2">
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

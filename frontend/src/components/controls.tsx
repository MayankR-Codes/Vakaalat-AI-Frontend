"use client";
import { useState, useEffect } from "react";
import { Copy, Check } from "lucide-react";
import { Button } from "./ui/button";
export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [status, set] = useState("");
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Copied");
        } catch {
          set("Select and copy manually");
        }
        setTimeout(() => set(""), 2400);
      }}
    >
      {status === "Copied" ? <Check /> : <Copy />}
      <span aria-live="polite">{status || label}</span>
    </Button>
  );
}
export function useBlobUrl(blob?: Blob) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!blob) return;
    const src = URL.createObjectURL(blob);
    let active = true;
    queueMicrotask(() => {
      if (active) set(src);
    });
    return () => {
      active = false;
      URL.revokeObjectURL(src);
    };
  }, [blob]);
  return blob ? url : "";
}

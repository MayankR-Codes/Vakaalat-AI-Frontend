"use client";
import { useState, useEffect, useRef } from "react";
import { Copy, Languages, Check, Volume2 } from "lucide-react";
import { Button } from "./ui/button";
import { api } from "@/lib/api";
import { Status, useTask } from "./session";
import type { Language } from "@/lib/types";
export function LanguageSelect({
  value,
  onChange,
}: {
  value: Language;
  onChange: (lang: Language) => void;
}) {
  return (
    <label className="language">
      <Languages size={18} />
      <select
        aria-label="Answer language"
        value={value}
        onChange={(e) => onChange(e.target.value as Language)}
      >
        <option value="en">English</option>
        <option value="hi">हिन्दी</option>
        <option value="hinglish">Hinglish</option>
      </select>
    </label>
  );
}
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
export function OutputActions({
  text,
  lang,
  audio,
}: {
  text: string;
  lang: Language;
  audio?: string | null;
}) {
  const task = useTask();
  const [clip, set] = useState<Blob>();
  const player = useRef<HTMLAudioElement>(null);
  const src = useBlobUrl(clip);
  const [failed, setFailed] = useState(false);
  const [part, choose] = useState(0);
  const chunks = text.match(/[\s\S]{1,4800}(?:\s|$)|[\s\S]{1,4800}/gu) || [
    text,
  ];
  function play(index: number) {
    setFailed(false);
    let spoken = chunks[index];
    if (audio?.startsWith("/api/v1/audio/synthesize?") && chunks.length === 1) {
      spoken =
        new URL(audio, location.origin).searchParams.get("text") || spoken;
    }
    task.run(
      "Preparing audio",
      (signal) =>
        api("audio/synthesize", { text: spoken, language: lang }, signal),
      (b) => {
        choose(index);
        set(b);
      },
    );
  }
  return (
    <div>
      <div className="row">
        <CopyButton text={text} />
        {!clip && (
          <Button
            size="sm"
            variant="ghost"
            disabled={!!task.busy}
            onClick={() => play(0)}
          >
            <Volume2 />
            Listen
          </Button>
        )}
        {src && (
          <audio
            ref={player}
            src={src}
            controls
            autoPlay
            aria-label="Listen to answer"
            onError={() => setFailed(true)}
            onEnded={() => {
              if (part + 1 < chunks.length) play(part + 1);
            }}
          />
        )}
        {clip && chunks.length > 1 && (
          <small>
            Part {part + 1} of {chunks.length}
          </small>
        )}
      </div>
      {failed && (
        <p role="alert">
          Playback unavailable.{" "}
          <button onClick={() => play(part)}>Try again</button>
        </p>
      )}
      <Status task={task} />
    </div>
  );
}

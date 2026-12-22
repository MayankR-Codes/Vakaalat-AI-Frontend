"use client";
import { useLayoutEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowUp,
  Languages,
  LoaderCircle,
  Mic,
  Paperclip,
  Square,
  X,
} from "lucide-react";
import { useBlobUrl } from "@/components/controls";
import type { Language } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { useTask, Status } from "@/components/session";
import { audio, transcribeAudio, useRecorder } from "@/components/attachment";
import { Waveform } from "./waveform";
import { Picker } from "./picker";
import "./results.css";
export const languages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" };

export function useComposerDock(docked: boolean) {
  const box = useRef<HTMLDivElement>(null);
  const previousBox = useRef<DOMRect | undefined>(undefined);

  // Leave the last line reachable as typing or voice controls resize the dock.
  useLayoutEffect(() => {
    const element = box.current;
    const main = element?.closest<HTMLElement>(".work-main");
    if (!docked || !element || !main) return;
    const measure = () =>
      main.style.setProperty("--dock-height", element.offsetHeight + "px");
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      main.style.removeProperty("--dock-height");
    };
  }, [docked]);

  // Some mobile keyboards shrink only the visual viewport.
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const panel = box.current?.closest<HTMLElement>(".work-panel");
    if (!docked || !viewport || !panel) return;
    function fitPanel() {
      if (viewport?.scale === 1) {
        panel?.style.setProperty(
          "--incident-viewport",
          viewport.height + viewport.offsetTop + "px",
        );
      }
    }
    fitPanel();
    viewport.addEventListener("resize", fitPanel);
    viewport.addEventListener("scroll", fitPanel);
    return () => {
      viewport.removeEventListener("resize", fitPanel);
      viewport.removeEventListener("scroll", fitPanel);
      panel.style.removeProperty("--incident-viewport");
    };
  }, [docked]);

  // Keep the same composer mounted while its grid position changes.
  useLayoutEffect(() => {
    const element = box.current;
    const before = previousBox.current;
    previousBox.current = undefined;
    if (
      !before ||
      !element ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const after = element.getBoundingClientRect();
    const move = element.animate(
      [
        {
          transformOrigin: "top left",
          transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width}, ${before.height / after.height})`,
        },
        { transformOrigin: "top left", transform: "none" },
      ],
      { duration: 280, easing: "ease-out" },
    );
    return () => move.cancel();
  }, [docked]);

  function capture() {
    previousBox.current = box.current?.getBoundingClientRect();
  }
  return { box, capture };
}

export function useComposer(
  docked: boolean,
  {
    initial = "",
    reviewAudio = false,
  }: { initial?: string; reviewAudio?: boolean } = {},
) {
  const [q, set] = useState(initial);
  const [lang, language] = useState<Language>("en");
  const analysis = useTask();
  const { box, capture } = useComposerDock(docked);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const task = useTask();
  const [tooShort, setTooShort] = useState(false);
  const [voiceError, report] = useState("");
  const [review, setReview] = useState(false);
  const [retry, setRetry] = useState<File>();
  const { stream, pending, time, start, stop } = useRecorder(
    (file, stoppedByUser) => {
      if (stoppedByUser) chooseAudio(file);
      else {
        setRetry(file);
        report("Recording ended early. Transcribe the audio captured so far?");
      }
    },
    report,
  );
  const recording = !!task.busy || pending || !!stream;
  const busy = !!analysis.busy || recording;

  function edit(text: string) {
    set(text);
    setTooShort(false);
    setReview(false);
    if (task.error) task.setError(undefined);
  }

  function chooseAudio(file: File) {
    if (
      !file.size ||
      file.size > 25 * 1024 * 1024 ||
      !audio.split(",").some((ext) => file.name.toLowerCase().endsWith(ext))
    ) {
      report("Choose a supported audio file up to 25 MB.");
      return;
    }
    report("");
    task.setError(undefined);
    setReview(false);
    if (reviewAudio) setRetry(file);
    else transcribe(file);
  }

  function transcribe(file: File) {
    report("");
    setRetry(file);
    task.run(
      "Transcribing",
      (signal) => transcribeAudio(file, signal),
      ({ text }) => {
        // The draft may change while the recording is being transcribed.
        set(
          (draft) =>
            draft + (draft && !/\s$/.test(draft) ? " " : "") + text.trim(),
        );
        setTooShort(false);
        setReview(true);
        setRetry(undefined);
        requestAnimationFrame(() => {
          const input = textarea.current;
          if (!input) return;
          input.focus({ preventScroll: true });
          input.setSelectionRange(input.value.length, input.value.length);
          input.scrollTop = input.scrollHeight;
        });
      },
    );
  }

  // Older browsers need a fallback for field-sizing, including width changes.
  useLayoutEffect(() => {
    const input = textarea.current;
    if (!input || CSS.supports("field-sizing", "content")) return;
    let width = 0;
    function fit() {
      if (!input || width === input.clientWidth) return;
      width = input.clientWidth;
      const top = input.scrollTop;
      input.style.height = "auto";
      input.style.height = input.scrollHeight + "px";
      input.scrollTop = top;
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(input);
    return () => observer.disconnect();
  }, [q]);

  function reset(draft = "") {
    capture();
    analysis.cancel();
    analysis.setError(undefined);
    edit(draft);
    report("");
    setRetry(undefined);
    textarea.current?.focus({ preventScroll: true });
  }

  function begin(submitted?: string) {
    if (!docked) capture();
    setReview(false);
    setRetry(undefined);
    report("");
    task.setError(undefined);
    set((draft) =>
      submitted !== undefined && draft.trim() === submitted.trim() ? "" : draft,
    );
    setTooShort(false);
  }

  function restore(text: string) {
    set((draft) => draft || text);
  }

  return {
    q,
    lang,
    busy,
    recording,
    analysis,
    begin,
    reset,
    restore,
    edit,
    form: {
      docked,
      q,
      lang,
      language,
      edit,
      analysis,
      task,
      box,
      textarea,
      busy,
      tooShort,
      setTooShort,
      stream,
      time,
      stop,
      report,
      setReview,
      setRetry,
      start,
      pending,
      review,
      voiceError,
      retry,
      transcribe,
      reviewAudio,
      chooseAudio,
    },
  };
}

type FormProps = {
  form: ReturnType<typeof useComposer>["form"];
  label: string;
  placeholder: string;
  sendLabel: string;
  micLabel: string;
  examples: Record<string, string>;
  short: boolean;
  minimum: number;
  limitMessage?: string;
  overLimit: boolean;
  onSubmit: () => void;
  children: ReactNode;
};

export function QuestionForm({
  form,
  label,
  placeholder,
  sendLabel,
  micLabel,
  examples,
  short,
  minimum,
  limitMessage,
  overLimit,
  onSubmit,
  children,
}: FormProps) {
  const {
    docked,
    q,
    lang,
    language,
    edit,
    analysis,
    task,
    box,
    textarea,
    busy,
    tooShort,
    setTooShort,
    stream,
    time,
    stop,
    report,
    setReview,
    setRetry,
    start,
    pending,
    review,
    voiceError,
    retry,
    transcribe,
    reviewAudio,
    chooseAudio,
  } = form;
  const preview = useBlobUrl(reviewAudio ? retry : undefined);
  const composing = useRef(false);
  const touch = useRef(false);
  const uploadInput = useRef<HTMLInputElement>(null);
  const message =
    limitMessage ||
    (tooShort && short ? `Enter at least ${minimum} characters.` : "");
  return (
    <form
      className="incident-form"
      data-audio-preview={reviewAudio}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || composing.current || overLimit) return;
        if (short) {
          setTooShort(true);
          textarea.current?.focus();
          return;
        }
        onSubmit();
      }}
    >
      <div className="incident-box" ref={box}>
        <textarea
          id="question"
          ref={textarea}
          value={q}
          onChange={(e) => edit(e.target.value)}
          rows={docked ? 1 : 3}
          enterKeyHint="enter"
          onPointerDown={(e) => {
            touch.current = e.pointerType === "touch";
          }}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={() => {
            composing.current = false;
          }}
          onKeyDown={(e) => {
            if (
              e.key !== "Enter" ||
              e.shiftKey ||
              composing.current ||
              e.nativeEvent.isComposing ||
              e.nativeEvent.keyCode === 229 ||
              touch.current ||
              window.matchMedia("(pointer: coarse)").matches
            )
              return;
            e.preventDefault();
            if (!e.repeat && !busy) e.currentTarget.form?.requestSubmit();
          }}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={overLimit || (tooShort && short)}
          aria-describedby={
            message
              ? "incident-message"
              : task.error || analysis.error
                ? "request-error"
                : undefined
          }
          required
        />
        {message && (
          <small id="incident-message" role="status">
            {message}
          </small>
        )}
        {stream ? (
          <>
            <div className="incident-toolbar">
              <div className="voice-meter">
                <span className="recording" role="timer">
                  <span className="sr-only">Recording </span>
                  {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
                </span>
                <Waveform stream={stream} />
              </div>
              <div className="incident-actions">
                <Button size="sm" variant="ghost" onClick={() => stop(true)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={() => stop()}>
                  <Square fill="currentColor" /> Stop
                </Button>
              </div>
            </div>
            <small className="voice-note">
              {reviewAudio
                ? "Stop to preview your recording before transcription."
                : "Stop sends only the audio for transcription. Review the text before sending it."}
            </small>
          </>
        ) : (
          <div className="incident-toolbar">
            <div className="incident-options">
              <Picker
                label="Answer language"
                options={languages}
                value={lang}
                onChange={language}
                icon={Languages}
              />
              {children}
            </div>
            <div className="incident-actions">
              {reviewAudio && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Upload audio"
                  title="Upload audio · 25 MB max"
                  disabled={busy}
                  onClick={() => uploadInput.current?.click()}
                >
                  <Paperclip />
                </Button>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="incident-mic"
                aria-label={micLabel}
                disabled={busy}
                onClick={() => {
                  report("");
                  setReview(false);
                  task.setError(undefined);
                  setRetry(undefined);
                  void start();
                }}
              >
                {pending ? <LoaderCircle className="animate-spin" /> : <Mic />}
              </Button>
              <Button
                type="submit"
                size="icon"
                aria-label={sendLabel}
                disabled={busy || overLimit}
              >
                <ArrowUp />
              </Button>
            </div>
          </div>
        )}
        {pending && (
          <small role="status" className="voice-note">
            Waiting for microphone permission…
          </small>
        )}
        {review && !message && (
          <small role="status" className="voice-note">
            Review the transcript before sending.
          </small>
        )}
        {voiceError && (
          <small role="alert" className="voice-note">
            {voiceError}
          </small>
        )}
        {task.error && analysis.error ? (
          <div className="notice" role="alert">
            {task.error.message}
          </div>
        ) : (
          <Status task={task} cancelable />
        )}
        <input
          hidden
          type="file"
          ref={uploadInput}
          accept={audio}
          aria-label="Choose audio"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) chooseAudio(file);
            e.target.value = "";
          }}
        />
        {reviewAudio && retry && !busy && (
          <div className="row tutor-audio">
            {preview && (
              <audio controls src={preview} aria-label="Recording preview" />
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => transcribe(retry)}
            >
              Transcribe to editable text
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Remove audio"
              onClick={() => {
                setRetry(undefined);
                report("");
                task.setError(undefined);
              }}
            >
              <X />
            </Button>
          </div>
        )}
        {!reviewAudio && !busy && (voiceError || (retry && task.error)) && (
          <div className="row">
            {retry && (
              <Button
                size="sm"
                variant="link"
                onClick={() => transcribe(retry)}
              >
                Transcribe recording
              </Button>
            )}
            <Button
              variant="link"
              size="sm"
              onClick={() => uploadInput.current?.click()}
            >
              Upload audio to transcribe
            </Button>
          </div>
        )}
      </div>
      {!docked && (
        <div className="incident-examples">
          <small>Try an example</small>
          {Object.entries(examples).map(([label, t]) => (
            <button
              type="button"
              className="chip"
              key={label}
              disabled={busy}
              onClick={() => {
                edit(t);
                textarea.current?.focus();
              }}
              title={t}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}

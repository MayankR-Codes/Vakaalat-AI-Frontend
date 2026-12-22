"use client";
import { useLayoutEffect, useState, useRef } from "react";
import {
  ArrowUp,
  BookOpen,
  Languages,
  LoaderCircle,
  Mic,
  Square,
} from "lucide-react";
import { api } from "@/lib/api";
import type { Language, Incident } from "@/lib/types";
import { PageTitle } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { useTask, Status } from "@/components/session";
import { audio, transcribeAudio, useRecorder } from "@/components/attachment";
import { Waveform } from "./waveform";
import { OutputActions } from "@/components/controls";
import { Picker } from "./picker";
import { Reading, SourceLinks } from "@/components/evidence";
const examples = {
  "Bag theft":
    "Someone grabbed my handbag while I was waiting at a bus stop and ran away.",
  "Online purchase":
    "A seller used a fake profile to collect an advance for a laptop and then blocked me.",
  Threats: "My neighbour threatened to damage my car unless I paid him money.",
};
// The API filters by indexed filename, independently of the display name.
const acts = {
  "": "All Acts",
  BNS: "BNS",
  BNSS: "BNSS",
  BNSA: "BSA",
  "IT ACT": "IT Act",
  "POCSO ACT": "POCSO Act",
  "NDPS ACT": "NDPS Act",
  "Motor Vehicle ACT": "Motor Vehicles Act",
  "Consumer Protection Act": "Consumer Protection Act",
  "Dowry Prohibition ACT": "Dowry Prohibition Act",
  "Protection Of Women From Domestic Violence Act, 2005":
    "Protection of Women from Domestic Violence Act, 2005",
  "ARMS ACT": "Arms Act",
  "Digital Personal Data Protection Act":
    "Digital Personal Data Protection Act",
  "CARE AND Protection OF Children ACT":
    "Juvenile Justice (Care and Protection of Children) Act",
  "CGST Act": "CGST Act",
  "Companies Act": "Companies Act",
  "Constitution Of India": "Constitution of India",
  "Copyright Act": "Copyright Act",
  "Environment (protection) Act, 1986": "Environment (Protection) Act, 1986",
  "Income Tax Act": "Income Tax Act",
  "Prevention Of Money Laundering Act": "Prevention of Money Laundering Act",
  "The Disaster Management Act": "Disaster Management Act",
  "THE Indian Contract ACT,": "Indian Contract Act",
  "THE Prevention OF Corruption ACT,": "Prevention of Corruption Act",
  "The SC And The ST": "SC and ST (Prevention of Atrocities) Act",
  "The Trade Marks Act": "Trade Marks Act",
  "Wildlife Protection Act": "Wildlife Protection Act",
};
const languages = { en: "English", hi: "हिन्दी", hinglish: "Hinglish" };
const yes = (value: boolean | null) =>
  value == null ? "Unknown" : value ? "Yes" : "No";
function Analysis({ data, lang }: { data: Incident; lang: Language }) {
  const sections = data.sections ?? [];
  const text = [
    data.primary_offense,
    data.primary_act,
    data.plain_explanation,
    ...sections.map((s) =>
      [
        s.section_number,
        s.section_title,
        s.punishment,
        s.old_equivalent,
        "Bailable — " + yes(s.is_bailable),
        "Cognizable — " + yes(s.is_cognizable),
      ]
        .filter(Boolean)
        .join(". "),
    ),
    data.recommended_action,
  ].join("\n");
  return (
    <Reading data={data}>
      <article className="paper answer flow" lang={lang === "hi" ? "hi" : "en"}>
        <small>AI interpretation · For legal information and study</small>
        <h2>
          {data.primary_act === "None"
            ? "Outside the scope of this tool"
            : data.primary_offense || "No offense identified"}
        </h2>
        {data.primary_act !== "None" && (
          <strong className="teal">{data.primary_act}</strong>
        )}
        <p>
          {data.plain_explanation ||
            "No explanation was returned. Add more detail and try again."}
        </p>
        {!sections.length && <p>No applicable sections were identified.</p>}
        {sections.map((s, i) => (
          <section key={i} className="inset flow">
            <h3>
              {s.section_number} · {s.section_title}
            </h3>
            <p>
              <b>Punishment</b>
              <br />
              {s.punishment}
            </p>
            {s.old_equivalent && <p>Legacy equivalent · {s.old_equivalent}</p>}
            <div className="row">
              <span>Bailable — {yes(s.is_bailable)}</span>
              <span>Cognizable — {yes(s.is_cognizable)}</span>
            </div>
          </section>
        ))}
        {data.recommended_action && (
          <section>
            <h3>Suggested next steps</h3>
            <p>{data.recommended_action}</p>
            <small>Confirm any action with a qualified lawyer.</small>
          </section>
        )}
        <OutputActions text={text} lang={lang} audio={data.audio_url} />
        <SourceLinks data={data} />
      </article>
    </Reading>
  );
}
export default function Offense() {
  const [q, set] = useState(""),
    [lang, language] = useState<Language>("en"),
    [act, choose] = useState("");
  const [response, show] = useState<{ data: Incident; lang: Language }>();
  const result = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false);
  const touch = useRef(false);
  const task = useTask();
  const uploadInput = useRef<HTMLInputElement>(null);
  const [tooShort, setTooShort] = useState(false);
  const [voiceError, report] = useState("");
  const [review, setReview] = useState(false);
  const [retry, setRetry] = useState<File>();
  const { stream, pending, time, start, stop } = useRecorder(
    (file, stoppedByUser) => {
      if (stoppedByUser) transcribe(file);
      else {
        setRetry(file);
        report("Recording ended early. Transcribe the audio captured so far?");
      }
    },
    report,
  );
  const busy = !!task.busy || pending || !!stream;
  const overLimit = q.length > 2000;
  const message = overLimit
    ? "Shorten your draft to 2,000 characters before sending."
    : q.length === 2000
      ? "You’ve reached the 2,000-character limit."
      : tooShort && q.trim().length < 5
        ? "Enter at least 5 characters."
        : "";

  function edit(text: string) {
    set(text);
    if (text.trim().length >= 5) setTooShort(false);
    setReview(false);
    if (task.error) task.setError(undefined);
  }

  function transcribe(file: File) {
    if (
      !file.size ||
      file.size > 25 * 1024 * 1024 ||
      !audio.split(",").some((ext) => file.name.toLowerCase().endsWith(ext))
    ) {
      report("Choose a supported audio file up to 25 MB.");
      return;
    }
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

  function submit() {
    if (busy || composing.current || overLimit) return;
    if (q.trim().length < 5) {
      setTooShort(true);
      textarea.current?.focus();
      return;
    }
    const fields = { language: lang, ...(act ? { filter_act: act } : {}) };
    setReview(false);
    report("");
    show(undefined);
    task.run(
      "Analysing the incident",
      (s) => api("offense/identify", { ...fields, query: q.trim() }, s),
      (data) => {
        show({ data, lang });
        requestAnimationFrame(() => {
          result.current?.focus();
          result.current?.scrollIntoView({ block: "start" });
        });
      },
    );
  }
  return (
    <>
      <PageTitle
        title="Offense Identifier"
        desc="Describe what happened in your own words. Leave out names and identifying details."
      />
      <form
        className="incident-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="incident-box">
          <textarea
            ref={textarea}
            value={q}
            onChange={(e) => edit(e.target.value)}
            rows={3}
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
            placeholder="For example, someone took my bag at the bus stop…"
            aria-label="What happened?"
            aria-invalid={overLimit || (tooShort && q.trim().length < 5)}
            aria-describedby={
              message
                ? "incident-message"
                : task.error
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
                Stop sends only the audio for transcription. Review the text
                before sending it for analysis.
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
                <Picker
                  label="Filter by Act"
                  options={acts}
                  value={act}
                  onChange={choose}
                  icon={BookOpen}
                  searchable
                />
              </div>
              <div className="incident-actions">
                <Button
                  size="icon"
                  variant="ghost"
                  className="incident-mic"
                  aria-label="Record audio"
                  disabled={busy}
                  onClick={() => {
                    report("");
                    setReview(false);
                    task.setError(undefined);
                    setRetry(undefined);
                    void start();
                  }}
                >
                  {pending ? (
                    <LoaderCircle className="animate-spin" />
                  ) : (
                    <Mic />
                  )}
                </Button>
                <Button
                  type="submit"
                  size="icon"
                  aria-label="Analyse incident"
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
          <Status task={task} cancelable />
          {!busy && (voiceError || (retry && task.error)) && (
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
              <input
                hidden
                type="file"
                ref={uploadInput}
                accept={audio}
                aria-label="Choose audio"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) transcribe(file);
                  e.target.value = "";
                }}
              />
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
            >
              {label}
            </button>
          ))}
        </div>
      </form>
      <div tabIndex={-1} ref={result} className="result">
        {response && <Analysis {...response} />}
      </div>
    </>
  );
}

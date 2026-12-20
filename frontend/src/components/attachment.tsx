"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FileUp, Mic, Square, Trash2 } from "lucide-react";
import { useBlobUrl } from "./controls";
import { Button } from "./ui/button";
import { Status, useTask } from "./session";
import { api, upload, ApiError } from "@/lib/api";
const audio = ".m4a,.aac,.wav,.mp3,.ogg,.webm,.flac,.wma";
const photo = ".jpg,.jpeg,.png,.webp";
const formats: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/aac": "aac",
};
type Props = {
  file?: File;
  setFile: (file?: File) => void;
  kind?: "image" | "audio" | "both";
  onText?: (s: string) => void;
  disabled?: boolean;
};
export function Attachment({
  file,
  setFile,
  kind = "audio",
  onText,
  disabled,
}: Props) {
  const accept =
    kind === "image" ? photo : kind === "audio" ? audio : audio + "," + photo;
  const isAudio =
    file &&
    audio.split(",").includes("." + file.name.split(".").pop()?.toLowerCase());
  const input = useRef<HTMLInputElement>(null);
  const session = useRef<MediaRecorder | null>(null);
  const alive = useRef(false);
  const [recording, record] = useState(false);
  const [pending, request] = useState(false);
  const [time, tick] = useState(0);
  const [info, report] = useState("");
  const task = useTask();
  const url = useBlobUrl(file);
  const busy = !!task.busy || disabled || pending;
  useEffect(() => {
    alive.current = true;
    function cleanup() {
      const r = session.current;
      if (r) {
        r.onstop = null;
        if (r.state !== "inactive") r.stop();
        r.stream.getTracks().forEach((t) => t.stop());
      }
      session.current = null;
    }
    window.addEventListener("pagehide", cleanup);
    return () => {
      alive.current = false;
      cleanup();
      window.removeEventListener("pagehide", cleanup);
    };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => tick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  function choose(f?: File) {
    report("");
    task.setError(undefined);
    if (
      f &&
      (!f.size ||
        f.size > 25 * 1024 * 1024 ||
        !accept.split(",").some((ext) => f.name.toLowerCase().endsWith(ext)))
    ) {
      task.setError(
        new ApiError("Choose a supported, non-empty file of 25 MB or less."),
      );
      return;
    }
    setFile(f);
  }
  async function start() {
    request(true);
    report("");
    task.setError(undefined);
    let stream: MediaStream | undefined;
    try {
      if (
        !window.isSecureContext ||
        !window.MediaRecorder ||
        !navigator.mediaDevices
      )
        throw Error();
      const mimeType = Object.keys(formats).find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      if (!mimeType) throw Error();
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType });
      session.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
        record(false);
        if (session.current !== recorder) return;
        session.current = null;
        const type = (chunks[0]?.type || recorder.mimeType).split(";")[0];
        if (formats[type])
          choose(new File(chunks, "recording." + formats[type], { type }));
        else
          task.setError(
            new ApiError(
              "Unsupported recording. Upload an audio file instead.",
            ),
          );
      };
      recorder.onerror = () => {
        stop(true);
        report("Recording interrupted. Upload a file or type your answer.");
      };
      let bytes = 0;
      recorder.addEventListener("dataavailable", (e) => {
        bytes += e.data.size;
        if (bytes > 24 * 1024 * 1024 && recorder.state === "recording")
          recorder.stop();
      });
      recorder.start(1000);
      setFile(undefined);
      tick(0);
      record(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      report(
        "Microphone unavailable. Allow access on HTTPS or localhost, upload a file, or type instead.",
      );
    } finally {
      request(false);
    }
  }
  function stop(discard = false) {
    const r = session.current;
    if (!r) return;
    if (discard) session.current = null;
    if (r.state !== "inactive") r.stop();
    r.stream.getTracks().forEach((t) => t.stop());
    record(false);
  }
  function transcribe() {
    if (file)
      task.run(
        "Transcribing",
        (s) => api("audio/transcribe", upload(file), s),
        (r) => {
          if (!r.text.trim())
            throw new ApiError(
              "No speech detected. Please try a clearer recording.",
            );
          onText?.(r.text);
          report(
            "Detected language — " +
              r.detected_language +
              ". Review the editable text before sending.",
          );
        },
      );
  }
  return (
    <div className="attachment flow">
      <input
        hidden
        ref={input}
        aria-label="Choose attachment"
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) choose(f);
          e.target.value = "";
        }}
      />
      {recording ? (
        <div className="row">
          <span role="status" className="recording">
            Recording {Math.floor(time / 60)}:
            {String(time % 60).padStart(2, "0")}
          </span>
          <Button size="sm" onClick={() => stop()}>
            <Square />
            Stop
          </Button>
          <Button size="sm" variant="outline" onClick={() => stop(true)}>
            Discard
          </Button>
        </div>
      ) : (
        <div className="row">
          {kind !== "image" && (
            <Button variant="outline" size="sm" disabled={busy} onClick={start}>
              <Mic />
              {pending
                ? "Waiting for microphone"
                : file
                  ? "Record again"
                  : "Record audio"}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <FileUp />
            {file
              ? "Replace file"
              : kind === "image"
                ? "Upload image"
                : kind === "audio"
                  ? "Upload audio"
                  : "Upload image or audio"}
          </Button>
          {file && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => choose()}
            >
              <Trash2 />
              Remove
            </Button>
          )}
        </div>
      )}
      {!recording && <small>{accept.replaceAll(",", ", ")} · 25 MB max</small>}
      {file && !recording && (
        <div className="flow">
          <p>
            {file.name} · {Math.ceil(file.size / 1024)} KB
          </p>
          {url &&
            (isAudio ? (
              <audio controls src={url} aria-label="Recording preview" />
            ) : (
              <Image
                unoptimized
                src={url}
                width={340}
                height={260}
                alt="Answer preview"
                className="preview"
              />
            ))}
          {isAudio && onText && (
            <Button variant="outline" disabled={busy} onClick={transcribe}>
              Transcribe to editable text
            </Button>
          )}
        </div>
      )}
      {info && <p role="status">{info}</p>}
      <Status task={task} />
    </div>
  );
}

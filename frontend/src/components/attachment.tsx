"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FileUp, Mic, Square, Trash2 } from "lucide-react";
import { useBlobUrl } from "./controls";
import { Button } from "./ui/button";
import { Status, useTask } from "./session";
import { api, upload, ApiError } from "@/lib/api";
export const audio = ".m4a,.aac,.wav,.mp3,.ogg,.webm,.flac,.wma";
const photo = ".jpg,.jpeg,.png,.webp";
const formats: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/aac": "aac",
};
export function useRecorder(
  onRecorded: (file: File, stoppedByUser: boolean) => void,
  onError: (message: string) => void,
) {
  const session = useRef<MediaRecorder | null>(null);
  const alive = useRef(false);
  const stoppedByUser = useRef(false);
  const [stream, setStream] = useState<MediaStream>();
  const [pending, request] = useState(false);
  const [time, tick] = useState(0);
  useEffect(() => {
    alive.current = true;
    function cleanup() {
      const r = session.current;
      session.current = null;
      if (!r) return;
      r.onstop = null;
      r.onerror = null;
      if (r.state !== "inactive") r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
    }
    window.addEventListener("pagehide", cleanup);
    return () => {
      alive.current = false;
      cleanup();
      window.removeEventListener("pagehide", cleanup);
    };
  }, []);
  useEffect(() => {
    if (!stream) return;
    const timer = setInterval(() => tick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [stream]);

  async function start() {
    if (session.current || pending) return;
    if (
      !window.isSecureContext ||
      !window.MediaRecorder ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      onError(
        "Microphone unavailable in this browser. Type or upload audio instead.",
      );
      return;
    }
    const mimeType = Object.keys(formats).find((t) =>
      MediaRecorder.isTypeSupported?.(t),
    );
    if (!mimeType) {
      onError("Recording isn't supported here. Type or upload audio instead.");
      return;
    }
    request(true);
    let media: MediaStream | undefined;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(media, { mimeType });
      session.current = recorder;
      stoppedByUser.current = false;
      const chunks: Blob[] = [];
      let bytes = 0;
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
        bytes += e.data.size;
        if (bytes > 24 * 1024 * 1024 && recorder.state === "recording")
          recorder.stop();
      };
      recorder.onstop = () => {
        recorder.stream.getTracks().forEach((t) => t.stop());
        if (session.current !== recorder) return;
        session.current = null;
        setStream(undefined);
        const type = (chunks[0]?.type || recorder.mimeType).split(";")[0];
        if (!formats[type] || !bytes || bytes > 25 * 1024 * 1024) {
          onError(
            "Couldn’t use this recording. Try a shorter recording or upload audio.",
          );
          return;
        }
        onRecorded(
          new File(chunks, "recording." + formats[type], { type }),
          stoppedByUser.current,
        );
      };
      recorder.onerror = () => {
        if (session.current !== recorder) return;
        stop(true);
        onError("Recording interrupted. Try again or type instead.");
      };
      recorder.start(1000);
      tick(0);
      setStream(media);
      return true;
    } catch (error) {
      media?.getTracks().forEach((t) => t.stop());
      session.current = null;
      onError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Microphone access denied. Allow access in your browser or type instead."
          : "Microphone unavailable. Check your device or type instead.",
      );
    } finally {
      request(false);
    }
  }

  function stop(discard = false) {
    const r = session.current;
    if (!r) return;
    stoppedByUser.current = !discard;
    if (discard) {
      session.current = null;
      setStream(undefined);
    }
    if (r.state !== "inactive") r.stop();
    r.stream.getTracks().forEach((t) => t.stop());
  }
  return { stream, pending, time, start, stop };
}

export async function transcribeAudio(file: File, signal: AbortSignal) {
  const result = await api("audio/transcribe", upload(file), signal);
  if (!result.text.trim())
    throw new ApiError("No speech detected. Please try a clearer recording.");
  return result;
}

type Props = {
  file?: File;
  setFile: (file?: File) => void;
  kind?: "image" | "audio" | "both";
  showFileHint?: boolean;
  onText?: (s: string) => void;
  disabled?: boolean;
};
export function Attachment({
  file,
  setFile,
  kind = "audio",
  showFileHint = true,
  onText,
  disabled,
}: Props) {
  const accept =
    kind === "image" ? photo : kind === "audio" ? audio : audio + "," + photo;
  const isAudio =
    file &&
    audio.split(",").includes("." + file.name.split(".").pop()?.toLowerCase());
  const input = useRef<HTMLInputElement>(null);
  const [info, report] = useState("");
  const task = useTask();
  const url = useBlobUrl(file);
  const {
    stream: recording,
    pending,
    time,
    start: startRecording,
    stop,
  } = useRecorder(choose, report);
  const busy = !!task.busy || disabled || pending;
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
    report("");
    task.setError(undefined);
    if (await startRecording()) setFile(undefined);
  }
  function transcribe() {
    if (file)
      task.run(
        "Transcribing",
        (s) => transcribeAudio(file, s),
        (r) => {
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
      {showFileHint && !recording && (
        <small>{accept.replaceAll(",", ", ")} · 25 MB max</small>
      )}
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

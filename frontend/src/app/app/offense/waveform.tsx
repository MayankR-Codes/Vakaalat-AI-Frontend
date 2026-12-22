import { useEffect, useRef } from "react";
import { AudioLines } from "lucide-react";

export function Waveform({ stream }: { stream: MediaStream }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (
      !node ||
      !ctx ||
      !window.AudioContext ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    audio.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    ctx.fillStyle = getComputedStyle(node).color;
    // Draw only recent peaks. The microphone never connects to the speakers.
    const peaks = Array(24).fill(0);
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const peak = samples.reduce(
        (max, sample) => Math.max(max, Math.abs(sample)),
        0,
      );
      peaks.shift();
      peaks.push(peak);
      ctx.clearRect(0, 0, node.width, node.height);
      peaks.forEach((value, i) => {
        const height = 4 + Math.min(48, Math.sqrt(value) * 82);
        ctx.fillRect(i * 10, (node.height - height) / 2, 5, height);
      });
    }, 65);
    node.hidden = false;
    return () => {
      clearInterval(timer);
      void audio.close();
    };
  }, [stream]);
  return (
    <span className="voice-wave" aria-hidden>
      <canvas ref={canvas} hidden width={240} height={56} />
      <AudioLines />
    </span>
  );
}

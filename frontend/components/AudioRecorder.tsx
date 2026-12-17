"use client";

import { useEffect, useRef, useState } from "react";

import { LEVEL_BARS, levelOf, pushLevel } from "@/components/shield/level";
import { labelClass, secondaryButtonClass } from "@/components/ui";
import { useServices } from "@/lib/apiContext";
import { concat, encodeWav, resample, WAV_SAMPLE_RATE } from "@/lib/wav";

const BUFFER_SIZE = 4096;

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface Capture {
  stream: MediaStream;
  context: AudioContext;
  node: ScriptProcessorNode;
  chunks: Float32Array[];
  timer: ReturnType<typeof setInterval>;
  speech: BrowserSpeechRecognition | null;
}

/** Record in the browser (encoded as WAV) or upload a file. Reports the chosen audio, or null when cleared.
 *  Also runs browser SpeechRecognition when available and passes live spoken text to `onTranscript`. */
export function AudioRecorder({ onAudio, onTranscript, disabled, large = false }: {
  onAudio: (audio: Blob | null) => void; onTranscript?: (text: string) => void; disabled?: boolean; large?: boolean;
}) {
  const { recordMaxSeconds } = useServices();
  const capture = useRef<Capture | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>([]);

  async function start() {
    setMicError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMicError("Microphone access was blocked. Allow it in the browser, or upload a recording.");
      return;
    }
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const node = context.createScriptProcessor(BUFFER_SIZE, 1, 1);
    const chunks: Float32Array[] = [];
    node.onaudioprocess = (e) => {
      const chunk = new Float32Array(e.inputBuffer.getChannelData(0));
      chunks.push(chunk);
      if (large) setLevels((prev) => pushLevel(prev, levelOf(chunk)));
    };
    source.connect(node);
    node.connect(context.destination);
    const started = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      setSeconds(elapsed);
      if (elapsed >= recordMaxSeconds) void stop();
    }, 250);
    let speech: BrowserSpeechRecognition | null = null;
    if (onTranscript && typeof window !== "undefined") {
      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const SpeechCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
      if (SpeechCtor) {
        try {
          speech = new SpeechCtor();
          speech.lang = "en-IN";
          speech.continuous = true;
          speech.interimResults = true;
          speech.onresult = (event) => {
            const parts: string[] = [];
            for (let i = 0; i < event.results.length; i++) {
              const item = event.results[i]?.[0]?.transcript;
              if (item) parts.push(item.trim());
            }
            onTranscript(parts.join(" ").trim());
          };
          speech.onerror = () => undefined;
          speech.start();
        } catch {
          speech = null;
        }
      }
    }
    capture.current = { stream, context, node, chunks, timer, speech };
    setSeconds(0);
    setLevels([]);
    setRecording(true);
    setChosen(null);
    onTranscript?.("");
    onAudio(null);
  }

  async function stop() {
    const c = capture.current;
    if (!c) return;
    capture.current = null;
    clearInterval(c.timer);
    try {
      c.speech?.stop();
    } catch {
      // Ignore speech stop errors.
    }
    c.node.disconnect();
    c.stream.getTracks().forEach((t) => t.stop());
    const rate = c.context.sampleRate;
    await c.context.close();
    setRecording(false);
    const wav = encodeWav(resample(concat(c.chunks), rate, WAV_SAMPLE_RATE), WAV_SAMPLE_RATE);
    setChosen("Recording ready");
    onAudio(wav);
  }

  useEffect(
    () => () => {
      const c = capture.current;
      if (!c) return;
      clearInterval(c.timer);
      try {
        c.speech?.stop();
      } catch {
        // Ignore speech stop errors.
      }
      c.stream.getTracks().forEach((t) => t.stop());
      void c.context.close();
    },
    [],
  );

  function onFile(file: File | undefined) {
    setChosen(file ? file.name : null);
    onTranscript?.("");
    onAudio(file ?? null);
  }

  if (large) {
    return (
      <div className="flex flex-col items-center gap-4 py-2">
        <button type="button" disabled={disabled} onClick={() => void (recording ? stop() : start())}
          className={`shield-mic ${recording ? "shield-mic-on" : ""}`}>
          <span className="shield-mic-ring" aria-hidden /><span className="shield-mic-ring" aria-hidden />
          <span className="sr-only">{recording ? "Stop recording" : "Record"}</span>
          <svg aria-hidden viewBox="0 0 24 24" className="relative h-9 w-9" fill="none" stroke="currentColor" strokeWidth={1.8}
            strokeLinecap="round">
            {recording ? <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
              : <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-6.5 9a6.5 6.5 0 0 0 13 0M12 18.5V21" />}
          </svg>
        </button>
        <div aria-hidden className="flex h-10 items-center gap-1">
          {Array.from({ length: LEVEL_BARS }, (_, i) => {
            const level = levels[i - (LEVEL_BARS - levels.length)] ?? 0;
            return <span key={i} className="shield-level" style={{ height: `${Math.max(8, level * 100)}%` }} />;
          })}
        </div>
        <p className="text-sm text-text-300" aria-live="polite">
          {recording ? <span className="text-danger-500">● Recording {seconds}s / {recordMaxSeconds}s · tap to stop</span>
            : chosen ?? "Tap to record the caller on speaker"}
        </p>
        <label className="dash-chip cursor-pointer">
          or upload a recording
          <input type="file" accept="audio/*" className="sr-only" disabled={disabled || recording}
            onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {micError && <p className="text-center text-sm text-warn-500">{micError}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className={labelClass}>Voice</span>
      <div className="flex flex-wrap items-center gap-3">
        {recording ? (
          <button type="button" className={secondaryButtonClass} onClick={() => void stop()}>
            Stop ({seconds}s / {recordMaxSeconds}s)
          </button>
        ) : (
          <button type="button" className={secondaryButtonClass} disabled={disabled} onClick={() => void start()}>
            Record
          </button>
        )}
        <label className={`${secondaryButtonClass} cursor-pointer`}>
          Upload file
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            disabled={disabled || recording}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        {recording && <span className="text-sm text-danger-500">● Recording</span>}
        {chosen && !recording && <span className="text-sm text-text-300">{chosen}</span>}
      </div>
      {micError && <p className="text-sm text-warn-500">{micError}</p>}
    </div>
  );
}

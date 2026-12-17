"use client";

import { useEffect, useRef, useState } from "react";

import { secondaryButtonClass } from "@/components/ui";
import { useServices } from "@/lib/apiContext";

const isLocalDemo = process.env.NEXT_PUBLIC_LOCAL_DEMO === "true";
const ttsCache = new Map<string, string>();

/** Plays an audio file from GET /audio/{file}, or speaks `tts:<text>` via Gnani Vachana TTS (with SpeechSynthesis fallback). */
export function AudioPlayer({ file, label }: { file: string; label: string }) {
  const { api } = useServices();
  const isTts = file.startsWith("tts:");
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loadingTts, setLoadingTts] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (isTts) return;
    let objectUrl: string | null = null;
    let live = true;
    api
      .getBlob(`/audio/${encodeURIComponent(file)}`)
      .then((blob) => {
        if (!live) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [api, file, isTts]);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      audioRef.current = null;
      if (isTts && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    },
    [isTts],
  );

  if (isTts) {
    const text = file.slice(4);
    const browserSpeechSupported = typeof window !== "undefined" && "speechSynthesis" in window;

    function speakFallback() {
      if (!browserSpeechSupported) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-IN";
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    }

    function playWavUrl(wavUrl: string) {
      const player = new Audio(wavUrl);
      audioRef.current = player;
      player.onended = () => setSpeaking(false);
      player.onerror = () => {
        setSpeaking(false);
        speakFallback();
      };
      setSpeaking(true);
      player.play().catch(() => {
        setSpeaking(false);
        speakFallback();
      });
    }

    async function toggleSpeak() {
      if (speaking) {
        audioRef.current?.pause();
        audioRef.current = null;
        if (browserSpeechSupported) window.speechSynthesis.cancel();
        setSpeaking(false);
        return;
      }

      const cached = ttsCache.get(text);
      if (cached) {
        playWavUrl(cached);
        return;
      }

      if (isLocalDemo) {
        setLoadingTts(true);
        try {
          const res = await fetch("/api/local/gnani/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size > 0) {
              const wavUrl = URL.createObjectURL(blob);
              ttsCache.set(text, wavUrl);
              setLoadingTts(false);
              playWavUrl(wavUrl);
              return;
            }
          }
        } catch {
          // Fall back to browser SpeechSynthesis below.
        } finally {
          setLoadingTts(false);
        }
      }

      speakFallback();
    }

    if (!isLocalDemo && !browserSpeechSupported) return null;
    return (
      <button
        type="button"
        disabled={loadingTts}
        onClick={() => void toggleSpeak()}
        aria-label={label}
        className={`${secondaryButtonClass} self-start text-xs`}
      >
        {loadingTts ? "Loading voice…" : speaking ? "■ Stop voice" : `▶ ${label}`}
      </button>
    );
  }

  if (failed) return <p className="text-sm text-text-500">Audio unavailable.</p>;
  if (!url) return <p className="text-sm text-text-500">Loading audio…</p>;
  return <audio controls src={url} aria-label={label} className="w-full" />;
}

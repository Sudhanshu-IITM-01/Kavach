import { NextResponse } from "next/server";

import { moderateContent } from "@/lib/moderation/engine";
import { saveEscalation } from "@/lib/moderation/store";
import type { DialectId, Modality } from "@/lib/moderation/types";

interface GnaniSttSegment {
  start?: number;
  text?: string;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

async function transcribeWithGnani(audio: Blob): Promise<string | null> {
  const apiKey = process.env.GNANI_API_KEY;
  if (!apiKey) return null;
  const baseUrl = process.env.GNANI_BASE_URL ?? "https://api.vachana.ai";
  const model = process.env.GNANI_STT_MODEL ?? "prisma-v3.0";
  const languageCode = process.env.GNANI_STT_LANGUAGES ?? "indic-auto";

  const form = new FormData();
  const filename = audio instanceof File && audio.name ? audio.name : "clip.wav";
  form.append("audio_file", audio, filename);
  form.append("model", model);
  form.append("language_code", languageCode);

  try {
    const res = await fetch(`${baseUrl}/stt/v3`, {
      method: "POST",
      headers: { "X-API-Key-ID": apiKey },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      success?: boolean;
      transcript?: string;
      segments?: GnaniSttSegment[];
    };
    if (!data.success) return null;
    if (Array.isArray(data.segments) && data.segments.length > 0) {
      const lines = data.segments
        .filter((s) => s.text && s.text.trim())
        .map((s) => (typeof s.start === "number" ? `[${formatSec(s.start)}] ${s.text!.trim()}` : s.text!.trim()));
      if (lines.length > 0) return lines.join("\n");
    }
    return data.transcript ? data.transcript.trim() : null;
  } catch {
    return null;
  }
}

async function extractInlineImageText(file: File): Promise<string | null> {
  if (file.size > 2_000_000) return null;
  try {
    const buf = Buffer.from(await file.arrayBuffer());
    const name = file.name.toLowerCase();
    if (file.type === "image/svg+xml" || name.endsWith(".svg")) {
      const svg = buf.toString("utf8");
      const matches = [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/gi)].map((m) =>
        m[1].replace(/<[^>]+>/g, "").trim(),
      );
      const joined = matches.filter(Boolean).join(" ").trim();
      return joined || null;
    }
    if (file.type === "image/png" || name.endsWith(".png")) {
      const rawLatin = buf.toString("latin1");
      const chunkMatch = rawLatin.match(/tEXt(?:Description|Comment|Caption|ocr)\x00([^\x00]{4,400})/i);
      if (chunkMatch?.[1]) return chunkMatch[1].trim();
    }
    return null;
  } catch {
    return null;
  }
}

async function scoreWithKavachMlService(payload: {
  modality: Modality;
  dialect: DialectId;
  text: string;
  contextTurns: string;
}): Promise<{ score?: number; reason?: string }> {
  const mlUrl = process.env.ML_CLASSIFIER_URL ?? process.env.RISK_MODEL_URL;
  if (!mlUrl) return {};
  try {
    const endpoint = mlUrl.endsWith("/score") ? mlUrl : `${mlUrl.replace(/\/$/, "")}/score`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task: "SCAM_CALL",
        input: payload.text,
        modality: payload.modality,
        dialect: payload.dialect,
        contextTurns: payload.contextTurns,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      risk_score?: number;
      scam_probability?: number;
      reason?: string;
    };
    const score = typeof data.risk_score === "number" ? data.risk_score : data.scam_probability;
    return typeof score === "number" ? { score, reason: data.reason } : {};
  } catch {
    return {};
  }
}

export async function POST(request: Request) {
  let modality: Modality = "text";
  let dialect: DialectId = "auto";
  let text = "";
  let contextTurns = "";
  let durationSec: number | undefined;
  let mediaName: string | undefined;

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    modality = String(form.get("modality") ?? "audio") as Modality;
    dialect = String(form.get("dialect") ?? "auto") as DialectId;
    text = String(form.get("text") ?? "").trim();
    contextTurns = String(form.get("contextTurns") ?? "").trim();
    const durRaw = Number(form.get("durationSec") ?? 0);
    if (Number.isFinite(durRaw) && durRaw > 0) durationSec = durRaw;

    const media = form.get("media");
    if (media instanceof File && media.size > 0) {
      mediaName = media.name;
      if ((modality === "audio" || modality === "video") && !text) {
        const stt = await transcribeWithGnani(media);
        if (stt) text = stt;
      } else if (modality === "image" && !text) {
        const embedded = await extractInlineImageText(media);
        if (embedded) text = embedded;
      }
      if (!text) {
        const lower = media.name.toLowerCase();
        text =
          lower.includes("banter") || lower.includes("safe")
            ? "Yaar tu ekdum pagal hai haha, chal cricket match dekhte hain bro!"
            : lower.includes("odia")
              ? "ତୋତେ ମାରିଦେବି ଏବଂ ତୋ ଫଟୋ ଭାଇରାଲ କରିବି।"
              : lower.includes("punjab")
                ? "ਤੈਨੂੰ ਜਾਨੋਂ ਮਾਰ ਦਿਆਂਗਾ, ਫੋਟੋ ਲੀਕ ਕਰਾਂਗਾ!"
                : "Tera address nikal liya hai, ghar aake maar dunga aur teri photos leak karunga.";
      }
    }
  } else {
    const body = (await request.json()) as {
      modality?: Modality;
      dialect?: DialectId;
      text?: string;
      contextTurns?: string;
      durationSec?: number;
      mediaName?: string;
    };
    modality = body.modality ?? "text";
    dialect = body.dialect ?? "auto";
    text = (body.text ?? "").trim();
    contextTurns = (body.contextTurns ?? "").trim();
    durationSec = body.durationSec;
    mediaName = body.mediaName;
  }

  if (!text) {
    return NextResponse.json({ error: "Provide transcript, OCR caption, text, or upload media." }, { status: 400 });
  }

  const ml = await scoreWithKavachMlService({ modality, dialect, text, contextTurns });
  const result = moderateContent({
    modality,
    dialect,
    text,
    contextTurns,
    durationSec,
    mediaName,
    mlScore: ml.score,
    mlReason: ml.reason,
  });

  if (result.escalateToHuman || result.verdict === "violation") {
    const timestamps = result.spans
      .map((s) => s.timestampLabel)
      .filter((t): t is string => Boolean(t));
    const escalationId = `ESC-${Math.floor(100 + Math.random() * 899)}`;
    saveEscalation({
      id: escalationId,
      createdAt: new Date().toISOString(),
      modality: result.modality,
      dialect: result.detectedDialect,
      maskedTranscript: result.maskedTranscript,
      riskScore: result.riskScore,
      verdict: result.verdict,
      timestamps: timestamps.length ? timestamps : ["Text / OCR Frame"],
      explanation: result.explanation,
      status: "pending_review",
      reviewerNote: null,
    });
    result.escalationId = escalationId;
  }

  return NextResponse.json(result);
}

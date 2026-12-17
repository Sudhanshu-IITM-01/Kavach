import { NextResponse } from "next/server";

const TTS_MAX_CHARS = 2048;

export async function POST(request: Request) {
  const apiKey = process.env.GNANI_API_KEY;
  const baseUrl = process.env.GNANI_BASE_URL ?? "https://api.vachana.ai";
  const model = process.env.GNANI_TTS_MODEL ?? "timbre-v3.0";
  const voice = process.env.GNANI_TTS_VOICE ?? "Shivani";

  if (!apiKey) {
    return NextResponse.json({ error: "GNANI_NOT_CONFIGURED" }, { status: 503 });
  }

  let body: { text?: string; language?: string };
  try {
    body = (await request.json()) as { text?: string; language?: string };
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const text = (body.text ?? "").trim().slice(0, TTS_MAX_CHARS);
  if (!text) {
    return NextResponse.json({ error: "TEXT_REQUIRED" }, { status: 400 });
  }

  const detectedHindi = /[\u0900-\u097F]/.test(text);
  const language = body.language ?? (detectedHindi ? "hi-IN" : "en-IN");

  try {
    const res = await fetch(`${baseUrl}/api/v1/tts/inference`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key-ID": apiKey,
      },
      body: JSON.stringify({
        text,
        voice,
        model,
        language,
        audio_config: { container: "wav", sample_rate: 24000 },
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        { error: "GNANI_TTS_FAILED", status: res.status, detail: detail.slice(0, 300) },
        { status: 502 },
      );
    }

    const contentType = res.headers.get("content-type") ?? "";
    const wav = await res.arrayBuffer();
    if (!contentType.startsWith("audio") || wav.byteLength === 0) {
      return NextResponse.json({ error: "GNANI_TTS_INVALID_AUDIO" }, { status: 502 });
    }

    return new Response(wav, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "GNANI_TTS_UNREACHABLE" }, { status: 502 });
  }
}

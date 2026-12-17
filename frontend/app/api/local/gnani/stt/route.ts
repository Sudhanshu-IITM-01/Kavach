import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const apiKey = process.env.GNANI_API_KEY;
  const baseUrl = process.env.GNANI_BASE_URL ?? "https://api.vachana.ai";
  const model = process.env.GNANI_STT_MODEL ?? "prisma-v3.0";
  const languageCode = process.env.GNANI_STT_LANGUAGES ?? "indic-auto";

  if (!apiKey) {
    return NextResponse.json({ error: "GNANI_NOT_CONFIGURED" }, { status: 503 });
  }

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_FORM_DATA" }, { status: 400 });
  }

  const audio = incoming.get("audio") ?? incoming.get("audio_file");
  if (!(audio instanceof Blob) || audio.size === 0) {
    return NextResponse.json({ error: "AUDIO_REQUIRED" }, { status: 400 });
  }

  const outbound = new FormData();
  const filename = audio instanceof File && audio.name ? audio.name : "recording.wav";
  outbound.append("audio_file", audio, filename);
  outbound.append("model", model);
  outbound.append("language_code", languageCode);

  try {
    const res = await fetch(`${baseUrl}/stt/v3`, {
      method: "POST",
      headers: { "X-API-Key-ID": apiKey },
      body: outbound,
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        { error: "GNANI_STT_FAILED", status: res.status, detail: detail.slice(0, 300) },
        { status: 502 },
      );
    }

    const data = (await res.json()) as {
      success?: boolean;
      transcript?: string;
      detected_language_code?: string;
    };
    if (data.success !== true || typeof data.transcript !== "string") {
      return NextResponse.json({ error: "GNANI_STT_EMPTY" }, { status: 502 });
    }

    return NextResponse.json({
      transcript: data.transcript.trim(),
      language: data.detected_language_code ?? null,
      provider: "gnani",
    });
  } catch {
    return NextResponse.json({ error: "GNANI_STT_UNREACHABLE" }, { status: 502 });
  }
}

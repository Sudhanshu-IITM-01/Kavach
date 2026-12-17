"""Probe Gnani Vachana TTS: POST {base}/api/v1/tts/inference -> raw audio bytes."""
import sys
from pathlib import Path

import httpx

from common import env, report, timed, timeout

OUT = Path(__file__).parent / "out"
TEXTS = {
    "hi-IN": "सावधान! यह एक धोखाधड़ी कॉल है। पुलिस कभी फोन पर पैसे नहीं मांगती। कॉल काट दीजिए।",
    "en-IN": "Warning! This is a scam call. Police never ask for money on a phone call. Please hang up.",
}


def probe_lang(lang: str, text: str) -> bool:
    name = f"gnani_tts:{lang}"
    payload = {
        "text": text,
        "model": env("GNANI_TTS_MODEL"),
        "voice": env("GNANI_TTS_VOICE"),
        "language": lang,
        "audio_config": {"container": "wav", "sample_rate": 24000},
    }
    with timed() as t:
        try:
            resp = httpx.post(
                f"{env('GNANI_BASE_URL')}/api/v1/tts/inference",
                headers={"X-API-Key-ID": env("GNANI_API_KEY")},
                json=payload,
                timeout=timeout(),
            )
        except httpx.HTTPError as exc:
            return report(name, False, None, f"network error: {exc}")
    if resp.status_code != 200 or not resp.headers.get("content-type", "").startswith("audio"):
        return report(name, False, t["ms"], f"HTTP {resp.status_code}: {resp.text[:300]}")
    OUT.mkdir(exist_ok=True)
    out_file = OUT / f"tts_{lang}.wav"
    out_file.write_bytes(resp.content)
    return report(name, True, t["ms"], f"saved {out_file} ({len(resp.content)} bytes) — listen to it")


def main() -> bool:
    return all([probe_lang(lang, text) for lang, text in TEXTS.items()])


if __name__ == "__main__":
    sys.exit(0 if main() else 1)

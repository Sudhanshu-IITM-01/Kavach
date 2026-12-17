"""Gnani: Prisma speech-to-text (POST /stt/v3, at most 30 s per request) and Vachana text-to-speech."""
from dataclasses import dataclass

import httpx
from fastapi import Request

from app.clients.http_call import send
from app.core.config import Settings
from app.core.errors import AppError, ErrorCode

# Provider limit from docs.gnani.ai (TTS limits): text including audio tags.
TTS_MAX_CHARS = 2048


@dataclass(frozen=True)
class SttResult:
    text: str
    language: str | None


class GnaniClient:
    def __init__(self, settings: Settings, transport: httpx.BaseTransport | None = None) -> None:
        self._settings = settings
        self._client = httpx.Client(base_url=settings.GNANI_BASE_URL, timeout=settings.PROVIDER_TIMEOUT_SECONDS,
                                    headers={"X-API-Key-ID": settings.GNANI_API_KEY}, transport=transport)

    def transcribe_wav(self, wav: bytes) -> SttResult:
        """One chunk of 16 kHz mono WAV, at most STT_CHUNK_SECONDS long. Gnani reads the format from the file name."""
        response = send(self._client, "POST", "/stt/v3", provider="gnani", operation="stt",
                        error_code=ErrorCode.STT_PROVIDER_ERROR,
                        data={"language_code": self._settings.GNANI_STT_LANGUAGES,
                              "model": self._settings.GNANI_STT_MODEL},
                        files={"audio_file": ("chunk.wav", wav, "audio/wav")})
        try:
            body = response.json()
        except ValueError as exc:
            raise AppError(ErrorCode.STT_PROVIDER_ERROR, "gnani stt: body is not JSON") from exc
        if body.get("success") is not True or not isinstance(body.get("transcript"), str):
            raise AppError(ErrorCode.STT_PROVIDER_ERROR, "gnani stt: unsuccessful response")
        return SttResult(text=body["transcript"].strip(), language=body.get("detected_language_code"))

    def synthesize(self, text: str, language: str) -> bytes:
        if not text.strip() or len(text) > TTS_MAX_CHARS:
            raise AppError(ErrorCode.TTS_PROVIDER_ERROR, "gnani tts: text empty or over the provider limit")
        payload = {"text": text, "model": self._settings.GNANI_TTS_MODEL, "voice": self._settings.GNANI_TTS_VOICE,
                   "language": language, "audio_config": {"container": "wav", "sample_rate": 24000}}
        response = send(self._client, "POST", "/api/v1/tts/inference", provider="gnani", operation="tts",
                        error_code=ErrorCode.TTS_PROVIDER_ERROR, json=payload)
        if not response.headers.get("content-type", "").startswith("audio") or not response.content:
            raise AppError(ErrorCode.TTS_PROVIDER_ERROR, "gnani tts: response is not audio")
        return response.content


def get_gnani_client(request: Request) -> GnaniClient:
    return request.app.state.gnani_client

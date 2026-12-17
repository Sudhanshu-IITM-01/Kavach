"""Speech in and out through Gnani. Gnani has no Odia voice: Odia families hear Hindi and read Odia text."""
from dataclasses import dataclass

from app.clients.ffmpeg_client import split_wav
from app.clients.gnani_client import GnaniClient

TTS_LANGUAGE = {
    "hi": "hi-IN",
    "en": "en-IN",
}


@dataclass(frozen=True)
class Transcript:
    text: str
    language: str


class VoiceService:
    def __init__(self, gnani: GnaniClient, chunk_seconds: int) -> None:
        self._gnani = gnani
        self._chunk_seconds = chunk_seconds

    def transcribe(self, wav: bytes) -> Transcript:
        """Gnani takes at most 30 s per request, so the call is sent in chunks and the text joined in order."""
        texts: list[str] = []
        languages: list[str] = []
        for chunk in split_wav(wav, self._chunk_seconds):
            result = self._gnani.transcribe_wav(chunk)
            if result.text:
                texts.append(result.text)
            if result.language:
                languages.append(result.language)
        language = max(set(languages), key=languages.count) if languages else "unknown"
        return Transcript(text=" ".join(texts).strip(), language=language)

    def speak(self, text: str, family_language: str) -> bytes:
        return self._gnani.synthesize(text, TTS_LANGUAGE.get(family_language, "hi-IN"))

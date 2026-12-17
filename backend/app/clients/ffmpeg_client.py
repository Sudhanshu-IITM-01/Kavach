"""ffmpeg adapter: any accepted upload -> 16 kHz mono 16-bit WAV, then fixed-length WAV chunks for speech-to-text.
Reads from a file path (MP4/M4A needs a seekable input); never shells out through a shell."""
import io
import subprocess
import tempfile
import wave
from pathlib import Path

from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger

log = get_logger("ffmpeg")
SAMPLE_RATE = 16000
FFMPEG_TIMEOUT_SECONDS = 60


class FfmpegClient:
    def __init__(self, ffmpeg_path: str) -> None:
        self._ffmpeg = ffmpeg_path

    def to_wav(self, source: Path) -> bytes:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "out.wav"
            cmd = [self._ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-i", str(source),
                   "-vn", "-ac", "1", "-ar", str(SAMPLE_RATE), "-sample_fmt", "s16", "-f", "wav", str(out)]
            try:
                result = subprocess.run(cmd, capture_output=True, timeout=FFMPEG_TIMEOUT_SECONDS, check=False)
            except subprocess.TimeoutExpired as exc:
                raise AppError(ErrorCode.AUDIO_UNSUPPORTED_FORMAT, "audio could not be decoded in time") from exc
            if result.returncode != 0 or not out.exists():
                log.info("ffmpeg_decode_failed", returncode=result.returncode)
                raise AppError(ErrorCode.AUDIO_UNSUPPORTED_FORMAT, "audio could not be decoded")
            return out.read_bytes()


def wav_seconds(wav: bytes) -> float:
    with wave.open(io.BytesIO(wav)) as reader:
        return reader.getnframes() / reader.getframerate()


def split_wav(wav: bytes, chunk_seconds: int) -> list[bytes]:
    """Split a PCM WAV into consecutive chunks of at most chunk_seconds, each a complete WAV file."""
    with wave.open(io.BytesIO(wav)) as reader:
        params = reader.getparams()
        frames_per_chunk = params.framerate * chunk_seconds
        chunks = []
        while True:
            frames = reader.readframes(frames_per_chunk)
            if not frames:
                break
            buffer = io.BytesIO()
            with wave.open(buffer, "wb") as writer:
                writer.setparams(params)
                writer.writeframes(frames)
            chunks.append(buffer.getvalue())
    return chunks

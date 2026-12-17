"""Stores call recordings and generated warnings on local disk as <uuid>.<ext>; validates uploads by file signature."""
import re
import uuid
from dataclasses import dataclass
from pathlib import Path

from app.core.errors import AppError, ErrorCode

_FILE_ID = re.compile(r"^[0-9a-f]{32}$")
_FILENAME = re.compile(r"^([0-9a-f]{32})\.([a-z0-9]{2,4})$")


def detect_format(data: bytes) -> str | None:
    """Audio type from the file's leading bytes, not from the client's declared content type."""
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"fLaC":
        return "flac"
    if len(data) >= 12 and data[4:8] == b"ftyp":
        return "m4a"
    if data[:3] == b"ID3":
        return "mp3"
    if len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xF6) == 0xF0:
        return "aac"
    if len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0:
        return "mp3"
    return None


@dataclass(frozen=True)
class StoredAudio:
    file_id: str
    filename: str
    path: Path


class AudioStorageService:
    def __init__(self, storage_dir: str, max_bytes: int, allowed_types: list[str]) -> None:
        self._dir = Path(storage_dir)
        self._max_bytes = max_bytes
        self._allowed = set(allowed_types)

    def validate(self, data: bytes | None) -> tuple[bytes, str]:
        """Returns the upload and its detected type (by file signature)."""
        if not data:
            raise AppError(ErrorCode.AUDIO_MISSING)
        if len(data) > self._max_bytes:
            raise AppError(ErrorCode.AUDIO_TOO_LARGE)
        kind = detect_format(data)
        if kind is None or kind not in self._allowed:
            raise AppError(ErrorCode.AUDIO_UNSUPPORTED_FORMAT)
        return data, kind

    def save(self, data: bytes, extension: str) -> StoredAudio:
        self._dir.mkdir(parents=True, exist_ok=True)
        file_id = uuid.uuid4().hex
        filename = f"{file_id}.{extension}"
        path = self._dir / filename
        path.write_bytes(data)
        return StoredAudio(file_id=file_id, filename=filename, path=path)

    def path_for(self, filename: str) -> Path:
        if not _FILENAME.match(filename):
            raise AppError(ErrorCode.AUDIO_NOT_FOUND)
        path = self._dir / filename
        if not path.is_file():
            raise AppError(ErrorCode.AUDIO_NOT_FOUND)
        return path

    def delete(self, filename: str | None) -> None:
        if filename and _FILENAME.match(filename):
            (self._dir / filename).unlink(missing_ok=True)


def is_file_id(value: str) -> bool:
    return bool(_FILE_ID.match(value))

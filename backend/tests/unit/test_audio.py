import subprocess

import pytest

from app.clients.ffmpeg_client import FfmpegClient, split_wav, wav_seconds
from app.core.errors import AppError, ErrorCode
from app.services.audio_storage_service import AudioStorageService, detect_format
from tests.conftest import make_wav


@pytest.mark.parametrize("data, kind", [
    (make_wav(0.1), "wav"), (b"OggS" + b"\0" * 20, "ogg"), (b"fLaC" + b"\0" * 20, "flac"),
    (b"\0\0\0\x20ftypM4A " + b"\0" * 8, "m4a"), (b"ID3\x04" + b"\0" * 20, "mp3"),
    (b"\xff\xfb\x90\x00" + b"\0" * 20, "mp3"), (b"\xff\xf1\x50\x80" + b"\0" * 20, "aac"),
    (b"%PDF-1.7", None), (b"", None),
])
def test_detect_format_by_signature(data, kind):
    assert detect_format(data) == kind


def storage(tmp_path, allowed=("wav", "mp3", "m4a")) -> AudioStorageService:
    return AudioStorageService(str(tmp_path), max_bytes=10_000_000, allowed_types=list(allowed))


@pytest.mark.parametrize("data, code", [
    (None, ErrorCode.AUDIO_MISSING), (b"", ErrorCode.AUDIO_MISSING),
    (b"OggS" + b"\0" * 20, ErrorCode.AUDIO_UNSUPPORTED_FORMAT), (b"hello", ErrorCode.AUDIO_UNSUPPORTED_FORMAT),
])
def test_validate_errors(tmp_path, data, code):
    with pytest.raises(AppError) as err:
        storage(tmp_path).validate(data)
    assert err.value.code == code


def test_validate_too_large(tmp_path):
    with pytest.raises(AppError) as err:
        AudioStorageService(str(tmp_path), 10, ["wav"]).validate(make_wav(0.1))
    assert err.value.code == ErrorCode.AUDIO_TOO_LARGE


def test_save_open_delete_and_traversal(tmp_path):
    store = storage(tmp_path)
    saved = store.save(b"data", "wav")
    assert store.path_for(saved.filename).read_bytes() == b"data"
    for bad in ("../secret.wav", saved.file_id, "x" * 32 + ".wav"):
        with pytest.raises(AppError):
            store.path_for(bad)
    store.delete(saved.filename)
    with pytest.raises(AppError):
        store.path_for(saved.filename)


def test_split_wav_chunks_and_duration():
    wav = make_wav(61)
    assert round(wav_seconds(wav)) == 61
    chunks = split_wav(wav, 28)
    assert [round(wav_seconds(c)) for c in chunks] == [28, 28, 5]


@pytest.mark.parametrize("suffix", ["mp3", "m4a"])
def test_ffmpeg_decodes_real_formats(settings, tmp_path, suffix):
    source = tmp_path / "in.wav"
    source.write_bytes(make_wav(2, rate=44100))
    encoded = tmp_path / f"call.{suffix}"
    subprocess.run([settings.FFMPEG_PATH, "-loglevel", "error", "-i", str(source), str(encoded)], check=True)
    assert detect_format(encoded.read_bytes()) == suffix
    wav = FfmpegClient(settings.FFMPEG_PATH).to_wav(encoded)
    assert detect_format(wav) == "wav" and 1.9 < wav_seconds(wav) < 2.2


def test_ffmpeg_rejects_garbage(settings, tmp_path):
    bad = tmp_path / "bad.wav"
    bad.write_bytes(b"RIFF\0\0\0\0WAVEnot really audio")
    with pytest.raises(AppError) as err:
        FfmpegClient(settings.FFMPEG_PATH).to_wav(bad)
    assert err.value.code == ErrorCode.AUDIO_UNSUPPORTED_FORMAT

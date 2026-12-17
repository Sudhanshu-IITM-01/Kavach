import io
import tarfile

import pytest
import zstandard

from train import extract


def _tar_bytes(members: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w") as tar:
        for name, data in members.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    return buffer.getvalue()


FILES = {"./adapter_config.json": b"{}", "./adapter_model.safetensors": b"weights"}


def test_zstd_archive_extracts(tmp_path):
    archive = tmp_path / "best-checkpoint.tgz"
    archive.write_bytes(zstandard.ZstdCompressor().compress(_tar_bytes(FILES)))
    extract(archive, tmp_path / "out")
    assert (tmp_path / "out/adapter_model.safetensors").read_bytes() == b"weights"


def test_gzip_archive_extracts(tmp_path):
    archive = tmp_path / "best-checkpoint.tgz"
    with tarfile.open(archive, "w:gz") as tar:
        for name, data in FILES.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    extract(archive, tmp_path / "out")
    assert (tmp_path / "out/adapter_config.json").read_bytes() == b"{}"


def test_path_traversal_rejected(tmp_path):
    archive = tmp_path / "evil.tgz"
    archive.write_bytes(zstandard.ZstdCompressor().compress(_tar_bytes({"../escaped.txt": b"x"})))
    with pytest.raises(tarfile.FilterError):
        extract(archive, tmp_path / "out")
    assert not (tmp_path / "escaped.txt").exists()

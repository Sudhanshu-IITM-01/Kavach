"""Probe Gnani Prisma STT: POST {base}/stt/v3 (multipart audio_file, language_code, model)."""
import sys
from pathlib import Path

import httpx

from common import env, report, timed, timeout

SAMPLES = Path(__file__).parent / "samples"


def probe_file(path: Path) -> bool:
    name = f"gnani_stt:{path.name}"
    if not path.exists():
        return report(name, False, None, f"missing sample {path}")
    with timed() as t, path.open("rb") as fh:
        try:
            resp = httpx.post(
                f"{env('GNANI_BASE_URL')}/stt/v3",
                headers={"X-API-Key-ID": env("GNANI_API_KEY")},
                data={"language_code": env("GNANI_STT_LANGUAGES"), "model": env("GNANI_STT_MODEL")},
                files={"audio_file": (path.name, fh)},
                timeout=timeout(),
            )
        except httpx.HTTPError as exc:
            return report(name, False, None, f"network error: {exc}")
    if resp.status_code != 200:
        return report(name, False, t["ms"], f"HTTP {resp.status_code}: {resp.text[:300]}")
    body = resp.json()
    detail = f"lang={body.get('detected_language_code')} transcript={body.get('transcript', '')[:200]!r}"
    return report(name, bool(body.get("success")), t["ms"], detail)


def main() -> bool:
    files = sys.argv[1:] or ["hindi_sample.wav", "english_sample.wav"]
    return all([probe_file(SAMPLES / f) for f in files])


if __name__ == "__main__":
    sys.exit(0 if main() else 1)

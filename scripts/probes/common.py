"""Shared helpers for the Phase 1 probes: strict env loading and result printing."""
import os
import time
from contextlib import contextmanager
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")


class MissingEnvError(RuntimeError):
    pass


def env(name: str) -> str:
    """Return a required env value. No defaults: a missing value is an error."""
    value = os.environ.get(name, "").strip()
    if not value:
        raise MissingEnvError(f"{name} is not set in scripts/probes/.env")
    return value


def timeout() -> float:
    return float(env("PROBE_TIMEOUT_SECONDS"))


@contextmanager
def timed():
    box = {}
    start = time.perf_counter()
    yield box
    box["ms"] = round((time.perf_counter() - start) * 1000)


def report(name: str, ok: bool, ms: int | None, detail: str) -> bool:
    status = "PASS" if ok else "FAIL"
    latency = f"{ms} ms" if ms is not None else "-"
    print(f"[{status}] {name} ({latency}) {detail}")
    return ok

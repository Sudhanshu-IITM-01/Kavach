"""Fixed-window request limits, counted in this process's memory.

This is limiting state, not a cache. Counts are per process, which matches the single API instance we run; several
instances would each count separately. Windows are aligned to the clock, so all counters reset together and old
windows are dropped wholesale, which keeps memory bounded.
"""
import threading
import time
from collections.abc import Callable

from app.core.errors import AppError, ErrorCode


class RateLimiter:
    def __init__(self, window_seconds: int, clock: Callable[[], float] = time.time) -> None:
        self._window = window_seconds
        self._clock = clock
        self._lock = threading.Lock()
        self._current = -1
        self._counts: dict[str, int] = {}

    def hit(self, key: str, limit: int) -> None:
        """Count one request for `key`; raises RATE_LIMITED (with seconds until the window resets) past `limit`."""
        now = self._clock()
        window = int(now // self._window)
        with self._lock:
            if window != self._current:
                self._current, self._counts = window, {}
            count = self._counts.get(key, 0) + 1
            self._counts[key] = count
        if count > limit:
            retry_after = max(1, int((window + 1) * self._window - now))
            raise AppError(ErrorCode.RATE_LIMITED, f"limit {limit} per {self._window}s", retry_after=retry_after)

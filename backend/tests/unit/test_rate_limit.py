import pytest

from app.core.errors import AppError, ErrorCode
from app.core.rate_limit import RateLimiter


class Clock:
    def __init__(self, now: float) -> None:
        self.now = now

    def __call__(self) -> float:
        return self.now


def test_allows_up_to_the_limit_then_refuses_with_retry_after():
    clock = Clock(1000.0)  # window 60s: 960..1020, 20 s left
    limiter = RateLimiter(60, clock)
    for _ in range(3):
        limiter.hit("k", 3)
    with pytest.raises(AppError) as err:
        limiter.hit("k", 3)
    assert err.value.code == ErrorCode.RATE_LIMITED and err.value.retry_after == 20


def test_new_window_resets_and_keys_are_separate():
    clock = Clock(1000.0)
    limiter = RateLimiter(60, clock)
    limiter.hit("a", 1)
    limiter.hit("b", 1)  # another key has its own count
    with pytest.raises(AppError):
        limiter.hit("a", 1)
    clock.now = 1020.0  # next window
    limiter.hit("a", 1)


def test_retry_after_is_at_least_one_second():
    clock = Clock(1019.9)
    limiter = RateLimiter(60, clock)
    limiter.hit("k", 1)
    with pytest.raises(AppError) as err:
        limiter.hit("k", 1)
    assert err.value.retry_after == 1

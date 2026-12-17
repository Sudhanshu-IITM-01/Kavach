"""One place for provider HTTP calls: timeout -> PROVIDER_TIMEOUT (504), any other failure -> the provider's code (502).
Logs latency, outcome and status only; never request or response bodies."""
import time

import httpx

from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger

log = get_logger("provider")


def send(client: httpx.Client, method: str, url: str, *, provider: str, operation: str, error_code: ErrorCode,
         **kwargs: object) -> httpx.Response:
    started = time.perf_counter()
    try:
        response = client.request(method, url, **kwargs)  # type: ignore[arg-type]
    except httpx.TimeoutException as exc:
        _log(provider, operation, "timeout", started)
        raise AppError(ErrorCode.PROVIDER_TIMEOUT, f"{provider} {operation} timed out") from exc
    except httpx.HTTPError as exc:
        _log(provider, operation, "error", started, error_type=type(exc).__name__)
        raise AppError(error_code, f"{provider} {operation}: {type(exc).__name__}") from exc
    if response.status_code >= 400:
        _log(provider, operation, "error", started, status=response.status_code)
        raise AppError(error_code, f"{provider} {operation}: HTTP {response.status_code}")
    _log(provider, operation, "ok", started, status=response.status_code)
    return response


def _log(provider: str, operation: str, outcome: str, started: float, **fields: object) -> None:
    log.info("provider_call", provider=provider, operation=operation, outcome=outcome,
             latency_ms=round((time.perf_counter() - started) * 1000), **fields)

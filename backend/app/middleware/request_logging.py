"""Log one line per request: method, route, status, latency."""
import time

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.logging import get_logger

log = get_logger("http")


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        started = time.perf_counter()
        response = await call_next(request)
        log.info("request", method=request.method, path=request.url.path,
                 status=response.status_code, latency_ms=round((time.perf_counter() - started) * 1000, 1))
        return response

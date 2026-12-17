"""Structured JSON logging with secret redaction."""
import logging
import sys

import structlog

_SECRET_MARKERS = ("key", "secret", "token", "password", "pin", "authorization")
QUIET_LOGGERS = ("httpx", "httpcore")


def _redact(_logger: object, _method: str, event: dict) -> dict:
    for name in list(event):
        if any(marker in name.lower() for marker in _SECRET_MARKERS):
            event[name] = "[REDACTED]"
    return event


def configure_logging(level: str) -> None:
    logging.basicConfig(format="%(message)s", stream=sys.stdout, level=level)
    # httpx logs every request URL at INFO, and some providers take their API key in the query string; the provider
    # call log (app/clients/http_call.py) already records each call without the URL.
    for noisy in QUIET_LOGGERS:
        logging.getLogger(noisy).setLevel(logging.WARNING)
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            _redact,
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(logging.getLevelName(level)),
        logger_factory=structlog.PrintLoggerFactory(),
        cache_logger_on_first_use=False,
    )


def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    return structlog.get_logger(name)

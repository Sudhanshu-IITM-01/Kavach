from app.core.logging import _redact


def test_secret_fields_redacted():
    event = _redact(None, "info", {"event": "x", "api_key": "abc", "pin": "1234", "path": "/p"})
    assert event == {"event": "x", "api_key": "[REDACTED]", "pin": "[REDACTED]", "path": "/p"}


def test_http_library_request_lines_are_silenced():
    """httpx logs each request URL at INFO; a provider key in a query string must not reach the logs."""
    import logging

    from app.core.logging import QUIET_LOGGERS, configure_logging

    configure_logging("INFO")
    assert "httpx" in QUIET_LOGGERS
    assert all(not logging.getLogger(name).isEnabledFor(logging.INFO) for name in QUIET_LOGGERS)

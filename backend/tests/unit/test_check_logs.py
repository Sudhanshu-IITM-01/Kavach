import pytest

from scripts.check_logs import check_lines

CLEAN = [
    '{"provider": "gnani", "operation": "stt", "outcome": "ok", "latency_ms": 766, "request_id": "2a2dbd52d2"}',
    '{"event": "request", "method": "POST", "path": "/api/v1/auth/login", "status": 401, "latency_ms": 212.4}',
    '{"event": "score", "task": "SCAM_CALL", "label": "SCAM_DIGITAL_ARREST", "confidence": 0.9977}',
    '{"event": "login", "pin": "[REDACTED]"}',
]


def test_clean_lines_pass():
    assert check_lines("api.log", CLEAN) == []


@pytest.mark.parametrize("line, rule", [
    ('{"token": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIzIiwiZXhwIjoxfQ.c2lnbmF0dXJlLXZhbHVl"}', "jwt"),
    ("Authorization: Bearer abcdefghijklmnopqrstuvwxyz", "bearer"),
    ('{"phone": "+919876543210"}', "phone"),
    ('{"pin": "1234"}', "pin_field"),
    ('{"header": "Set-Cookie: raksha_refresh=abc"}', "cookie"),
    ('{"event": "x", "note": "ଆପଣଙ୍କ କଲ୍"}', "indian_script"),
    ('{"transcript": "CBI officer bol raha hoon"}', "transcript_field"),
    ('{"blob": "' + "A" * 240 + '"}', "audio_bytes"),
])
def test_each_leak_is_caught(line, rule):
    assert [f.rule for f in check_lines("api.log", [line])] == [rule]

import httpx
import pytest

from app.clients.risk_model_client import RiskModelClient
from app.core.errors import AppError, ErrorCode

GOOD = {"task": "SCAM_CALL", "label": "SAFE_BANK", "probabilities": {"SAFE_BANK": 1.0}, "model_id": "m",
        "latency_ms": 5}


def client_with(handler) -> RiskModelClient:
    return RiskModelClient("http://risk.test", "s" * 40, 1.0, transport=httpx.MockTransport(handler))


def test_score_success_sends_task_and_input():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = request.read()
        seen["auth"] = request.headers.get("authorization")
        return httpx.Response(200, json=GOOD)

    result = client_with(handler).score("SCAM_CALL", "Caller: hello")
    assert result.label == "SAFE_BANK" and b'"task":"SCAM_CALL"' in seen["body"].replace(b" ", b"")
    assert seen["auth"] == "Bearer " + "s" * 40


def _raise_timeout(request):
    raise httpx.ReadTimeout("slow", request=request)


def _raise_connect(request):
    raise httpx.ConnectError("down", request=request)


@pytest.mark.parametrize("handler, code", [
    (_raise_timeout, ErrorCode.PROVIDER_TIMEOUT),
    (_raise_connect, ErrorCode.RISK_MODEL_ERROR),
    (lambda r: httpx.Response(500, json={"detail": "boom"}), ErrorCode.RISK_MODEL_ERROR),
    (lambda r: httpx.Response(200, content=b"not json"), ErrorCode.RISK_MODEL_ERROR),
    (lambda r: httpx.Response(200, json={"label": "x"}), ErrorCode.RISK_MODEL_ERROR),
])
def test_errors_are_mapped(handler, code):
    with pytest.raises(AppError) as err:
        client_with(handler).score("SCAM_CALL", "t")
    assert err.value.code == code

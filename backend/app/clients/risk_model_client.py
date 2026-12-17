"""HTTP adapter for the self-hosted risk model (ml/serve). Logs latency and outcome, never transcripts."""
import time

import httpx
from fastapi import Request
from pydantic import ValidationError

from app.core.errors import AppError, ErrorCode
from app.core.logging import get_logger
from app.schemas.risk import ModelScore

log = get_logger("risk_model")


class RiskModelClient:
    def __init__(self, base_url: str, token: str, timeout_seconds: float,
                 transport: httpx.BaseTransport | None = None) -> None:
        self._base_url = base_url
        self._headers = {"Authorization": f"Bearer {token}"}
        self._timeout = timeout_seconds
        self._transport = transport

    def score(self, task: str, payload: str | dict) -> ModelScore:
        started = time.perf_counter()
        try:
            with httpx.Client(base_url=self._base_url, headers=self._headers, timeout=self._timeout,
                              transport=self._transport) as client:
                response = client.post("/score", json={"task": task, "input": payload})
            response.raise_for_status()
            result = ModelScore.model_validate(response.json())
        except httpx.TimeoutException as exc:
            self._log(task, "timeout", started)
            raise AppError(ErrorCode.PROVIDER_TIMEOUT, "risk model timed out") from exc
        except (httpx.HTTPError, ValueError, ValidationError) as exc:
            self._log(task, "error", started, error_type=type(exc).__name__)
            raise AppError(ErrorCode.RISK_MODEL_ERROR, type(exc).__name__) from exc
        self._log(task, "ok", started, label=result.label)
        return result

    @staticmethod
    def _log(task: str, outcome: str, started: float, **fields: object) -> None:
        log.info("risk_model_call", task=task, outcome=outcome,
                 latency_ms=round((time.perf_counter() - started) * 1000), **fields)


def get_risk_model_client(request: Request) -> RiskModelClient:
    return request.app.state.risk_model_client

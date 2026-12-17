"""Risk-model HTTP service: POST /score {task, input} -> label + probabilities. Logs never contain transcripts."""
import hmac
import json
import logging
import time
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from common.labels import (
    LABELS_BY_TASK,
    PERILS,
    TASK_PRICE_RISK,
    TASK_SCAM_CALL,
    PriceProfile,
    render_price_prompt,
    render_scam_prompt,
)
from serve.scoring import LabelScorer, softmax

log = logging.getLogger("risk_model")


class ProfileIn(BaseModel):
    occupation: str = Field(min_length=1, max_length=80)
    district: str = Field(min_length=1, max_length=80)
    peril: Literal[PERILS]  # type: ignore[valid-type]
    weekly_income_inr: int = Field(gt=0)
    coverage_amount_inr: int = Field(gt=0)


class ScamRequest(BaseModel):
    task: Literal["SCAM_CALL"]
    input: str = Field(min_length=1, max_length=20_000)


class PriceRequest(BaseModel):
    task: Literal["PRICE_RISK"]
    input: ProfileIn


ScoreRequest = Annotated[ScamRequest | PriceRequest, Field(discriminator="task")]


class ScoreResponse(BaseModel):
    task: str
    label: str
    probabilities: dict[str, float]
    model_id: str
    latency_ms: int


def build_prompt(request: ScamRequest | PriceRequest) -> str:
    if isinstance(request, ScamRequest):
        return render_scam_prompt(request.input)
    return render_price_prompt(PriceProfile(**request.input.model_dump()))


def bearer_guard(token: str):
    """Every scoring request must carry the shared secret as `Authorization: Bearer <token>` (constant-time check)."""
    expected = f"Bearer {token}".encode()

    def check(authorization: Annotated[str | None, Header()] = None) -> None:
        if authorization is None or not hmac.compare_digest(authorization.encode(), expected):
            raise HTTPException(status_code=401, detail="missing or wrong token")

    return check


def create_app(scorer: LabelScorer, token: str) -> FastAPI:
    app = FastAPI(title="Raksha risk model", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None)
    guard = bearer_guard(token)

    @app.get("/health")
    def health() -> dict:
        return {"status": "ok", "model_id": scorer.model_id}

    @app.post("/score", response_model=ScoreResponse, dependencies=[Depends(guard)])
    def score(request: ScoreRequest) -> ScoreResponse:
        started = time.perf_counter()
        probabilities = softmax(scorer.label_logprobs(build_prompt(request), LABELS_BY_TASK[request.task]))
        label = max(probabilities, key=probabilities.__getitem__)
        latency_ms = round((time.perf_counter() - started) * 1000)
        log.info(json.dumps({"event": "score", "task": request.task, "label": label,
                             "confidence": round(probabilities[label], 4), "latency_ms": latency_ms}))
        return ScoreResponse(task=request.task, label=label, probabilities=probabilities,
                             model_id=scorer.model_id, latency_ms=latency_ms)

    return app


__all__ = ["TASK_PRICE_RISK", "TASK_SCAM_CALL", "create_app"]

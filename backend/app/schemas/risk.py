from pydantic import BaseModel, Field

from app.models.enums import Verdict


class ModelScore(BaseModel):
    """Body returned by the risk-model service's POST /score."""
    task: str
    label: str
    probabilities: dict[str, float]
    model_id: str
    latency_ms: int


class CallRisk(BaseModel):
    verdict: Verdict
    scam_type: str | None
    scam_probability: float = Field(ge=0, le=1)
    label: str
    model_id: str

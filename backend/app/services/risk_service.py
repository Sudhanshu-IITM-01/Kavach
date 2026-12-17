"""RiskService: the fine-tuned model scores calls for Scam Shield. Weather Cover pricing is rule-based (Phase 6)."""
from app.clients.risk_model_client import RiskModelClient
from app.core.errors import AppError, ErrorCode
from app.models.enums import Verdict
from app.schemas.risk import CallRisk, ModelScore
from app.services.risk_labels import SCAM_LABELS, TASK_SCAM_CALL

# A SUSPICIOUS call counts half towards scam probability: it shows pressure or probing but no money demand yet.
SUSPICIOUS_SCAM_WEIGHT = 0.5

_SCAM_PREFIX, _SUSPICIOUS = "SCAM_", "SUSPICIOUS"


class RiskService:
    def __init__(self, client: RiskModelClient, scam_threshold: float, suspicious_threshold: float) -> None:
        self._client = client
        self._scam_threshold = scam_threshold
        self._suspicious_threshold = suspicious_threshold

    def score_call(self, transcript: str) -> CallRisk:
        result = self._checked(self._client.score(TASK_SCAM_CALL, transcript), SCAM_LABELS)
        probs = result.probabilities
        p_scam = sum(p for label, p in probs.items() if label.startswith(_SCAM_PREFIX))
        probability = min(1.0, p_scam + SUSPICIOUS_SCAM_WEIGHT * probs.get(_SUSPICIOUS, 0.0))
        # Thresholds (from .env, tuned on the real-world set) decide the verdict rather than the top label group:
        # the model's SUSPICIOUS class is weak (recall 0.40), so risky calls are judged on total scam probability.
        if probability >= self._scam_threshold:
            verdict = Verdict.SCAM
        elif probability >= self._suspicious_threshold:
            verdict = Verdict.SUSPICIOUS
        else:
            verdict = Verdict.SAFE
        scam_type = None
        if verdict != Verdict.SAFE:
            top = max((label for label in probs if label.startswith(_SCAM_PREFIX)), key=probs.__getitem__)
            scam_type = top.removeprefix(_SCAM_PREFIX).lower()
        return CallRisk(verdict=verdict, scam_type=scam_type, scam_probability=probability,
                        label=result.label, model_id=result.model_id)

    @staticmethod
    def _checked(result: ModelScore, allowed: tuple[str, ...]) -> ModelScore:
        if result.label not in allowed or set(result.probabilities) != set(allowed):
            raise AppError(ErrorCode.RISK_MODEL_ERROR, "model returned labels outside the contract")
        return result
